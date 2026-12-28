import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickSections, runSections, emptied, diffCounts } from '../../scripts/sections.mjs';
import { dataDates } from '../../src/lib.js';

const NOW = new Date('2026-11-08T06:17:00Z');
const quiet = { log: () => {}, alert: () => {} };
const fail = async () => { throw new Error('HTTP 503'); };

test('every section builds and is stamped with the run time', async () => {
  const out = await runSections({ a: async () => ({ n: 1 }), b: async () => [2] }, { now: NOW, ...quiet });
  assert.equal(out.generated, '2026-11-08T06:17:00.000Z');
  assert.deepEqual(out.a, { n: 1 });
  assert.deepEqual(out.b, [2]);
  assert.deepEqual(out.asOf, { a: '2026-11-08T06:17:00.000Z', b: '2026-11-08T06:17:00.000Z' });
  assert.deepEqual(out.failed, []);
});

test('a failing section keeps its last values and date, is listed and raises an alert', async () => {
  const previous = { generated: '2026-11-08T06:17:00.000Z', asOf: { a: '2026-11-01T06:17:00.000Z' }, a: { n: 0 } };
  const alerts = [];
  const out = await runSections({ a: fail, b: async () => 'ok' }, { now: NOW, previous, log: quiet.log, alert: (m) => alerts.push(m) });
  assert.deepEqual(out.a, { n: 0 });
  assert.equal(out.asOf.a, '2026-11-01T06:17:00.000Z');
  assert.equal(out.b, 'ok');
  assert.deepEqual(out.failed, [{ section: 'a', error: 'HTTP 503' }]);
  assert.match(alerts.join(), /a failed.*2026-11-01.*HTTP 503/);
});

test('a failing section without earlier values stops the run', async () => {
  await assert.rejects(runSections({ a: fail }, { now: NOW, ...quiet }), /a: HTTP 503/);
});

test('a section that loses all of its values counts as failed', async () => {
  const before = { date: '2026-10-25', classes: { rare: 900, common: 20, unknown: 7 }, disorders: 927 };
  const after = { date: null, classes: {}, disorders: 0 };
  const previous = { generated: '2026-11-01T06:17:00.000Z', a: before };
  const out = await runSections({ a: async () => after }, { now: NOW, previous, ...quiet });
  assert.deepEqual(out.a, before);
  assert.match(out.failed[0].error, /a\.classes had values last time and is empty now/);
  assert.equal(emptied({ n: 120 }, { n: 0 }), 'n');
  assert.equal(emptied({ n: 3 }, { n: 0 }), null);
  assert.equal(emptied(undefined, after), null);
});

test('named sections rebuild alone and the rest carry over', async () => {
  const previous = { generated: '2026-11-01T06:17:00.000Z', asOf: { a: '2026-11-01T06:17:00.000Z', b: '2026-10-25T06:17:00.000Z' }, a: 1, b: 2 };
  const out = await runSections({ a: fail, b: async () => 20 }, { now: NOW, previous, only: ['b'], ...quiet });
  assert.equal(out.a, 1);
  assert.equal(out.b, 20);
  assert.deepEqual(out.failed, []);
  assert.deepEqual(out.asOf, { a: '2026-11-01T06:17:00.000Z', b: '2026-11-08T06:17:00.000Z' });
});

test('a misspelled section name is an error, not a full rebuild', () => {
  assert.deepEqual(pickSections({ a: 1, b: 1 }, ['b']), ['b']);
  assert.deepEqual(pickSections({ a: 1, b: 1 }, []), []);
  assert.throws(() => pickSections({ a: 1, b: 1 }, ['c']), /Unknown section: c/);
});

test('the date line names one day, or the range when a section is older', () => {
  const generated = '2026-12-27T13:27:30.073Z';
  assert.equal(dataDates({ generated }), 'Data as of 27 December 2026');
  assert.equal(dataDates({ generated, asOf: { a: generated } }), 'Data as of 27 December 2026');
  assert.equal(dataDates({ generated, asOf: { a: generated, b: '2026-12-13T06:17:00.000Z' } }), 'Data from 13 December 2026 to 27 December 2026');
});

test('diffCounts lists the counts that moved, largest relative change first', () => {
  const before = { clinvar: 1000, gwas: 500, dbsnp: 1197210835, papers: 10 };
  const after = { clinvar: 1100, gwas: 500, dbsnp: 1197210836, papers: 12, pgs: 5 };
  assert.deepEqual(diffCounts(before, after), [
    { key: 'papers', before: 10, after: 12, delta: 2 },
    { key: 'clinvar', before: 1000, after: 1100, delta: 100 },
    { key: 'dbsnp', before: 1197210835, after: 1197210836, delta: 1 },
  ]);
  assert.deepEqual(diffCounts(undefined, after), []);
});
