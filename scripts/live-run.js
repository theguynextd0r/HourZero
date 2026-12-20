// Live end-to-end run: creates tickets in your Jira site and measures how long HourZero
// takes to stamp them. Usage (in Codespaces, where FORGE_EMAIL / FORGE_API_TOKEN are set):
//   SITE=hourzero-dev.atlassian.net PROJECT=HD COUNT=20 npm run live-run
// It uses set B tickets (security ones first, then normal ones) and writes results/live-run.json.
// Note: Forge says trigger events can take up to 3 minutes to arrive.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const { SITE, PROJECT, FORGE_EMAIL, FORGE_API_TOKEN } = process.env;
const COUNT = Number(process.env.COUNT || 20);
if (!SITE || !PROJECT || !FORGE_EMAIL || !FORGE_API_TOKEN) {
  console.error('Set SITE, PROJECT, FORGE_EMAIL and FORGE_API_TOKEN.');
  process.exit(1);
}
const auth = 'Basic ' + Buffer.from(`${FORGE_EMAIL}:${FORGE_API_TOKEN}`).toString('base64');
const base = `https://${SITE.replace(/^https?:\/\//, '').replace(/\/$/, '')}`;

async function call(path, options = {}) {
  const res = await fetch(base + path, {
    ...options,
    headers: { Authorization: auth, Accept: 'application/json', 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${res.status} ${path}: ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const all = JSON.parse(readFileSync('dataset/tickets-b-holdout.json', 'utf8')).tickets;
const sec = all.filter((t) => t.security);
const norm = all.filter((t) => !t.security);
const half = Math.ceil(COUNT / 2);
const sample = [...sec.slice(0, half), ...norm.slice(0, COUNT - half)];

const project = await call(`/rest/api/3/project/${PROJECT}`);
const issueType = (project.issueTypes || []).find((t) => !t.subtask && /task|request|incident/i.test(t.name)) || project.issueTypes.find((t) => !t.subtask);
console.log(`Project ${PROJECT}, issue type "${issueType.name}". Creating ${sample.length} tickets...`);

const created = [];
for (const t of sample) {
  const [summary, ...rest] = t.text.split(/(?<=[.!?])\s+/);
  const body = {
    fields: {
      project: { key: PROJECT },
      issuetype: { id: issueType.id },
      summary: `[live-run ${t.id}] ${summary.slice(0, 200)}`,
      description: { type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text: t.text }] }] },
    },
  };
  const issue = await call('/rest/api/3/issue', { method: 'POST', body: JSON.stringify(body) });
  created.push({ id: t.id, key: issue.key, expectedSecurity: t.security, createdAt: Date.now() });
  await sleep(500);
}

console.log('Waiting for HourZero (polling every 10s, up to 6 minutes)...');
const deadline = Date.now() + 6 * 60 * 1000;
while (Date.now() < deadline && created.some((c) => c.expectedSecurity && c.stampedAt === undefined)) {
  for (const c of created) {
    if (c.stampedAt !== undefined) continue;
    try {
      const prop = await call(`/rest/api/3/issue/${c.key}/properties/hourzero`);
      if (prop?.value) c.stampedAt = Date.parse(prop.value.assessedAt) || Date.now();
    } catch { /* 404 until stamped */ }
  }
  await sleep(10000);
}

for (const c of created) {
  c.flagged = c.stampedAt !== undefined;
  c.secondsToStamp = c.flagged ? Math.round((c.stampedAt - c.createdAt) / 100) / 10 : null;
}
const secs = created.filter((c) => c.secondsToStamp !== null).map((c) => c.secondsToStamp).sort((a, b) => a - b);
const summary = {
  site: SITE,
  ranAt: new Date().toISOString(),
  ticketsCreated: created.length,
  securityTickets: created.filter((c) => c.expectedSecurity).length,
  securityFlagged: created.filter((c) => c.expectedSecurity && c.flagged).length,
  normalTicketsFlagged: created.filter((c) => !c.expectedSecurity && c.flagged).length,
  secondsToStamp: secs.length ? { median: secs[Math.floor(secs.length / 2)], max: secs[secs.length - 1], min: secs[0] } : null,
  tickets: created,
};
mkdirSync('results', { recursive: true });
writeFileSync('results/live-run.json', JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ ...summary, tickets: undefined }, null, 2));
console.log('Saved results/live-run.json');
