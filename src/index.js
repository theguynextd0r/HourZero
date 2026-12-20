// HourZero Forge functions: Jira trigger + Rovo actions (also exposed as MCP tools).
import api, { route } from '@forge/api';
import { assessTicket, labelsFor, commentADF, adfToText } from './assess.js';
import { DEFAULT_PACKS } from './clocks.js';

const PROPERTY_KEY = 'hourzero';

function packs() {
  const raw = process.env.HOURZERO_PACKS;
  return raw ? raw.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean) : DEFAULT_PACKS;
}

async function jira(asUser, path, options) {
  const requester = asUser ? api.asUser() : api.asApp();
  const res = await requester.requestJira(path, {
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    ...options,
  });
  const body = res.status === 204 ? null : await res.text();
  if (!res.ok) throw new Error(`Jira ${res.status}: ${body?.slice(0, 300)}`);
  return body ? JSON.parse(body) : null;
}

async function loadIssue(key, asUser) {
  const issue = await jira(asUser, route`/rest/api/3/issue/${key}?fields=summary,description,created,reporter`);
  const text = `${issue.fields.summary || ''}\n${adfToText(issue.fields.description)}`.trim();
  return { key: issue.key, text, createdAt: issue.fields.created };
}

async function getProperty(key, asUser) {
  try {
    const prop = await jira(asUser, route`/rest/api/3/issue/${key}/properties/${PROPERTY_KEY}`);
    return prop?.value || null;
  } catch {
    return null;
  }
}

// Writes the assessment to the ticket. Each step is independent so one failure
// (e.g. Due date not on the project's screen) doesn't block the others.
async function writeAssessment(key, a) {
  const results = {};
  const record = {
    version: a.version,
    type: a.type,
    severity: a.severity,
    personalData: a.personalData,
    awareAt: a.awareAt,
    assessedAt: a.assessedAt,
    clocks: a.clocks.map(({ id, authority, what, dueAt, source }) => ({ id, authority, what, dueAt, source })),
    evidence: a.evidence,
  };
  try {
    await jira(false, route`/rest/api/3/issue/${key}/properties/${PROPERTY_KEY}`, { method: 'PUT', body: JSON.stringify(record) });
    results.property = 'ok';
  } catch (e) { results.property = String(e.message); }

  try {
    // Internal note for agents (JSM: sd.public.comment internal=true). Ignored on non-JSM projects.
    await jira(false, route`/rest/api/3/issue/${key}/comment`, {
      method: 'POST',
      body: JSON.stringify({ body: commentADF(a), properties: [{ key: 'sd.public.comment', value: { internal: true } }] }),
    });
    results.comment = 'ok';
  } catch (e) { results.comment = String(e.message); }

  const fields = {};
  if (a.earliestClock) fields.duedate = a.earliestClock.dueAt.slice(0, 10);
  const update = { labels: labelsFor(a).map((l) => ({ add: l })) };
  for (const override of [true, false]) {
    try {
      const q = override ? route`/rest/api/3/issue/${key}?overrideScreenSecurity=true` : route`/rest/api/3/issue/${key}`;
      await jira(false, q, { method: 'PUT', body: JSON.stringify({ fields, update }) });
      results.fields = override ? 'ok' : 'ok (no override)';
      break;
    } catch (e) {
      results.fields = String(e.message);
    }
  }
  if (results.fields && !results.fields.startsWith('ok')) {
    // Fall back to labels only (Due date may not be on the screen).
    try {
      await jira(false, route`/rest/api/3/issue/${key}`, { method: 'PUT', body: JSON.stringify({ update }) });
      results.fields = 'labels only';
    } catch (e) { results.fields = String(e.message); }
  }
  // Raise Jira priority for high / critical incidents (never lowers it). Separate call so a
  // project without these priority names doesn't block the other updates.
  const priority = a.severity === 'critical' ? 'Highest' : a.severity === 'high' ? 'High' : null;
  if (priority) {
    try {
      await jira(false, route`/rest/api/3/issue/${key}`, { method: 'PUT', body: JSON.stringify({ fields: { priority: { name: priority } } }) });
      results.priority = priority;
    } catch (e) { results.priority = String(e.message); }
  }
  return results;
}

function summarize(a, key) {
  return {
    issueKey: key,
    isSecurity: a.isSecurity,
    type: a.type,
    severity: a.severity,
    personalData: a.personalData,
    evidence: a.evidence,
    awareAt: a.awareAt,
    clocks: a.clocks,
    reporterGuidance: a.playbook?.reporter || [],
    responderChecklist: a.playbook?.responder || [],
    method: 'Deterministic rules v3 (no AI). Every deadline is a candidate that a person must confirm.',
  };
}

// ---------------------------------------------------------------------------
// Trigger: runs on every new Jira / JSM issue.
// ---------------------------------------------------------------------------
export async function onIssueCreated(event) {
  const key = event?.issue?.key;
  if (!key) return;
  if (await getProperty(key, false)) return; // already assessed
  const issue = await loadIssue(key, false);
  const a = assessTicket({ text: issue.text, createdAt: issue.createdAt, packs: packs() });
  if (!a.isSecurity) {
    console.log(`[hourzero] ${key}: not security (score ${a.score})`);
    return;
  }
  const results = await writeAssessment(key, a);
  console.log(`[hourzero] ${key}: ${a.type}/${a.severity}, clocks=${a.clocks.length}, detector=${a.detectorMs}ms`, JSON.stringify(results));
}

// ---------------------------------------------------------------------------
// Rovo actions / MCP tools
// ---------------------------------------------------------------------------
function issueKeyFrom(payload) {
  return (payload?.issueKey || payload?.context?.jira?.issueKey || '').trim().toUpperCase();
}

export async function assessTicketAction(payload) {
  const key = issueKeyFrom(payload);
  if (!key) return { error: 'Please give a Jira issue key, for example HD-12.' };
  const issue = await loadIssue(key, true);
  const a = assessTicket({ text: issue.text, createdAt: issue.createdAt, packs: packs() });
  const stored = await getProperty(key, true);
  return { ...summarize(a, key), alreadyStamped: Boolean(stored) };
}

export async function assessTextAction(payload) {
  const text = String(payload?.text || '').slice(0, 5000);
  if (!text.trim()) return { error: 'Please give the ticket or report text to assess.' };
  const awareAt = payload?.awareAt && !Number.isNaN(Date.parse(payload.awareAt)) ? payload.awareAt : new Date().toISOString();
  const a = assessTicket({ text, createdAt: awareAt, packs: packs() });
  return summarize(a, null);
}

export async function listClocksAction() {
  const found = await jira(true, route`/rest/api/3/search/jql`, {
    method: 'POST',
    body: JSON.stringify({
      jql: 'labels = hourzero-clock AND statusCategory != Done ORDER BY duedate ASC',
      fields: ['summary', 'duedate', 'status', 'labels'],
      maxResults: 20,
    }),
  });
  const now = Date.now();
  const items = [];
  for (const issue of found?.issues || []) {
    const rec = await getProperty(issue.key, true);
    const clocks = (rec?.clocks || []).map((c) => ({
      ...c,
      hoursLeft: Math.round(((Date.parse(c.dueAt) - now) / 3600000) * 10) / 10,
    }));
    items.push({
      issueKey: issue.key,
      summary: issue.fields.summary,
      status: issue.fields.status?.name,
      type: rec?.type,
      severity: rec?.severity,
      personalData: rec?.personalData,
      awareAt: rec?.awareAt,
      clocks,
    });
  }
  return { count: items.length, tickets: items };
}

export async function stampTicketAction(payload) {
  const key = issueKeyFrom(payload);
  if (!key) return { error: 'Please give a Jira issue key, for example HD-12.' };
  const issue = await loadIssue(key, true); // checks the user can see the issue
  const a = assessTicket({ text: issue.text, createdAt: issue.createdAt, packs: packs() });
  if (!a.isSecurity) return { issueKey: key, stamped: false, reason: 'No security signals found by the rules.' };
  const results = await writeAssessment(key, a);
  return { issueKey: key, stamped: true, results, ...summarize(a, key) };
}
