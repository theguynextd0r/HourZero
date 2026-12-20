// HourZero evaluation. Usage: npm run eval [-- path/to/tickets.json]
// Runs detector v1 (keyword baseline) and v2 (production) on a labelled ticket set and
// prints metrics. Writes results/eval-<set>.json. Deterministic: same input, same numbers.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { basename } from 'node:path';
import { performance } from 'node:perf_hooks';
import { detect, detectV1 } from '../src/detector.js';
import { detect as detectV2 } from './detector-v2-frozen.js';
import { isBreachLike } from '../src/clocks.js';

const file = process.argv[2] || 'dataset/tickets.json';
const data = JSON.parse(readFileSync(file, 'utf8'));
const tickets = data.tickets;

function pct(n, d) {
  return d === 0 ? 'n/a' : `${((100 * n) / d).toFixed(1)}%`;
}

function evaluate(name, fn) {
  let tp = 0, fp = 0, fn_ = 0, tn = 0;
  let typeOk = 0, typeN = 0;
  let pdTp = 0, pdFp = 0, pdFn = 0;
  let clockTp = 0, clockFp = 0, clockFn = 0, clockFpNormal = 0, clockFpHard = 0;
  let hardFlagged = 0;
  const times = [];
  const errors = [];

  for (const t of tickets) {
    const t0 = performance.now();
    const r = fn(t.text);
    times.push(performance.now() - t0);

    if (t.security && r.isSecurity) tp++;
    else if (!t.security && r.isSecurity) { fp++; if (t.hard) hardFlagged++; }
    else if (t.security && !r.isSecurity) fn_++;
    else tn++;

    if (t.security && r.isSecurity) {
      typeN++;
      if (r.type === t.type) typeOk++;
    }

    const pdPred = r.personalData === 'likely';
    if (pdPred && t.pdExplicit) pdTp++;
    else if (pdPred && !t.pdExplicit) pdFp++;
    else if (!pdPred && t.pdExplicit) pdFn++;

    const clockPred = r.version === 'v1'
      ? r.isSecurity // v1 has no notion of blocked attempts: every flag starts a clock
      : isBreachLike(r);
    if (clockPred && t.clock) clockTp++;
    else if (clockPred && !t.clock) {
      clockFp++;
      if (!t.security) { clockFpNormal++; if (t.hard) clockFpHard++; }
    } else if (!clockPred && t.clock) clockFn++;

    const wrong = (t.security !== r.isSecurity) || (t.security && r.isSecurity && r.type !== t.type);
    if (wrong) errors.push({ id: t.id, expected: t.security ? t.type : 'not security', got: r.isSecurity ? r.type : 'not security', text: t.text });
  }

  const precision = tp / (tp + fp);
  const recall = tp / (tp + fn_);
  const f1 = (2 * precision * recall) / (precision + recall);
  times.sort((a, b) => a - b);
  const normals = tickets.filter((t) => !t.security).length;
  const hards = tickets.filter((t) => t.hard).length;

  return {
    detector: name,
    tickets: tickets.length,
    detection: { tp, fp, fn: fn_, tn, precision: +precision.toFixed(3), recall: +recall.toFixed(3), f1: +f1.toFixed(3) },
    falseAlarmsOnNormalTickets: `${fp}/${normals} (${pct(fp, normals)})`,
    falseAlarmsOnHardNegatives: `${hardFlagged}/${hards} (${pct(hardFlagged, hards)})`,
    typeAccuracyOnDetected: `${typeOk}/${typeN} (${pct(typeOk, typeN)})`,
    personalDataExplicit: { tp: pdTp, fp: pdFp, fn: pdFn, precision: +(pdTp / (pdTp + pdFp || 1)).toFixed(3), recall: +(pdTp / (pdTp + pdFn || 1)).toFixed(3) },
    clockDecision: {
      tp: clockTp, fp: clockFp, fn: clockFn,
      falseClockStartsOnNormalTickets: `${clockFpNormal}/${normals}`,
      falseClockStartsOnHardNegatives: `${clockFpHard}/${hards}`,
    },
    latencyMs: {
      median: +times[Math.floor(times.length / 2)].toFixed(3),
      p95: +times[Math.floor(times.length * 0.95)].toFixed(3),
      max: +times[times.length - 1].toFixed(3),
    },
    errors,
  };
}

const results = [
  evaluate('v1 keywords', detectV1),
  evaluate('v2 rules (frozen)', detectV2),
  evaluate('v3 rules (production)', detect),
];
const P = results.length - 1;

const metric = (label, get) => [label, ...results.map(get)];
const rows = [
  ['Metric', ...results.map((r) => r.detector)],
  metric('Detection precision', (r) => r.detection.precision),
  metric('Detection recall', (r) => r.detection.recall),
  metric('Detection F1', (r) => r.detection.f1),
  metric('False alarms, normal tickets', (r) => r.falseAlarmsOnNormalTickets),
  metric('False alarms, hard negatives', (r) => r.falseAlarmsOnHardNegatives),
  metric('Type accuracy (detected)', (r) => r.typeAccuracyOnDetected),
  metric('Personal data precision', (r) => r.personalDataExplicit.precision),
  metric('Personal data recall', (r) => r.personalDataExplicit.recall),
  metric('False clock starts, normal', (r) => r.clockDecision.falseClockStartsOnNormalTickets),
  metric('Clock decision tp / fp / fn', (r) => `${r.clockDecision.tp} / ${r.clockDecision.fp} / ${r.clockDecision.fn}`),
  metric('Median ms / ticket', (r) => r.latencyMs.median),
];
console.log(`\nHourZero evaluation on ${file} (${tickets.length} tickets)\n`);
const w = rows[0].map((_, i) => Math.max(...rows.map((r) => String(r[i]).length)));
for (const r of rows) console.log(r.map((c, i) => String(c).padEnd(w[i])).join(' | '));
console.log(`\n${results[P].detector} errors (${results[P].errors.length}):`);
for (const e of results[P].errors) console.log(`  ${e.id}: expected ${e.expected}, got ${e.got} :: ${e.text.slice(0, 90)}`);

mkdirSync('results', { recursive: true });
const out = `results/eval-${basename(file, '.json')}.json`;
writeFileSync(out, JSON.stringify({ file, node: process.version, results }, null, 2));
console.log(`\nSaved ${out}`);
