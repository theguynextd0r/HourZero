// Deadline arithmetic tests with hand-calculated answers. Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeClocks } from '../src/clocks.js';

const breach = { isSecurity: true, type: 'data_leak', severity: 'high', personalData: 'likely', flags: {} };
const due = (clocks, id) => clocks.find((c) => c.id === id)?.dueAt;

test('GDPR and NDPA: 72 hours after awareness', () => {
  const c = computeClocks(breach, '2026-12-20T09:00:00Z', ['GDPR', 'NG']);
  assert.equal(due(c, 'gdpr-art33'), '2026-12-23T09:00:00.000Z');
  assert.equal(due(c, 'ng-ndpa-s40'), '2026-12-23T09:00:00.000Z');
  assert.equal(due(c, 'ng-cert-72h'), '2026-12-23T09:00:00.000Z');
});

test('72 hours counts weekends (no business-day skipping)', () => {
  // Friday 17:30 UTC -> Monday 17:30 UTC
  const c = computeClocks(breach, '2026-12-18T17:30:00Z', ['GDPR']);
  assert.equal(due(c, 'gdpr-art33'), '2026-12-21T17:30:00.000Z');
});

test('Timezone offsets are converted to UTC correctly', () => {
  // 10:00 in Lagos (UTC+1) is 09:00 UTC
  const c = computeClocks(breach, '2026-12-20T10:00:00+01:00', ['GDPR']);
  assert.equal(due(c, 'gdpr-art33'), '2026-12-23T09:00:00.000Z');
});

test('NIS2 staged deadlines: 24h, 72h, then one month after notification', () => {
  const c = computeClocks(breach, '2026-12-20T09:00:00Z', ['NIS2']);
  assert.equal(due(c, 'nis2-early-warning'), '2026-12-21T09:00:00.000Z');
  assert.equal(due(c, 'nis2-notification'), '2026-12-23T09:00:00.000Z');
  assert.equal(due(c, 'nis2-final-report'), '2027-01-23T09:00:00.000Z');
});

test('NIS2 final report: month-end clamps (Jan 29 + 72h = Feb 1 -> Mar 1)', () => {
  const c = computeClocks(breach, '2027-01-29T12:00:00Z', ['NIS2']);
  assert.equal(due(c, 'nis2-notification'), '2027-02-01T12:00:00.000Z');
  assert.equal(due(c, 'nis2-final-report'), '2027-03-01T12:00:00.000Z');
});

test('Month clamp: Jan 28 + 72h = Jan 31 -> Feb 28 (2027 is not a leap year)', () => {
  const c = computeClocks(breach, '2027-01-28T00:00:00Z', ['NIS2']);
  assert.equal(due(c, 'nis2-final-report'), '2027-02-28T00:00:00.000Z');
});

test('Clocks are sorted earliest first', () => {
  const c = computeClocks(breach, '2026-12-20T09:00:00Z');
  const dues = c.map((x) => x.dueAt);
  assert.deepEqual(dues, [...dues].sort());
  assert.equal(c[0].id, 'nis2-early-warning');
});

test('Phishing reported without credentials entered: no personal-data clocks', () => {
  const blocked = { isSecurity: true, type: 'phishing', severity: 'medium', personalData: 'none', flags: { credentialsEntered: false } };
  assert.equal(computeClocks(blocked, '2026-12-20T09:00:00Z').length, 0);
});

test('Phishing with credentials entered: personal-data clocks become candidates', () => {
  const entered = { isSecurity: true, type: 'phishing', severity: 'high', personalData: 'possible', flags: { credentialsEntered: true } };
  const c = computeClocks(entered, '2026-12-20T09:00:00Z', ['GDPR']);
  assert.equal(due(c, 'gdpr-art33'), '2026-12-23T09:00:00.000Z');
});

test('Not a security ticket: no clocks', () => {
  assert.equal(computeClocks({ isSecurity: false }, '2026-12-20T09:00:00Z').length, 0);
});

test('No personal data and medium severity: no clocks', () => {
  const a = { isSecurity: true, type: 'malware', severity: 'medium', personalData: 'none', flags: {} };
  assert.equal(computeClocks(a, '2026-12-20T09:00:00Z').length, 0);
});

test('Invalid awareness date is rejected', () => {
  assert.throws(() => computeClocks(breach, 'not a date'));
});

test('hoursLeft is measured from "now"', () => {
  const c = computeClocks(breach, '2026-12-20T09:00:00Z', ['GDPR'], new Date('2026-12-22T09:00:00Z'));
  assert.equal(c[0].hoursLeft, 24);
});
