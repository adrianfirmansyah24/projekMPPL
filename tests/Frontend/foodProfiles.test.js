import test from 'node:test';
import assert from 'node:assert/strict';
import { foodProfiles } from '../../resources/js/foodProfiles.js';

test('uses the latest report per child even if history is unsorted', () => {
  const older = { id: 2, nama_anak: 'Anak A', usia_bulan: 24, created_at: '2026-10-01', report: { growth: { status: 'Pendek' } } };
  const latest = { id: 7, nama_anak: 'Anak A', usia_bulan: 25, created_at: '2026-11-01', report: { growth: { status: 'Dalam rentang rujukan' } } };
  const other = { id: 8, nama_anak: 'Anak B', usia_bulan: 84, created_at: '2026-11-02', report: { mode: 'kuesioner' } };
  const profiles = foodProfiles([older, other, latest]);
  assert.equal(profiles.length, 2);
  assert.equal(profiles[1].screeningId, 7);
  assert.equal(profiles[1].age, 25);
  assert.equal(profiles[1].report.growth.status, 'Dalam rentang rujukan');
  assert.equal(profiles[0].screeningId, 8);
});

test('local profile IDs cannot be mistaken for a saved examination', () => {
  const profiles = foodProfiles([{ id: 15, nama_anak: 'Anak A' }], [
    { id: 15, name: 'Anak B', age: 24 },
    { id: 'local-16', name: 'Anak C', age: 30 },
    { id: 17, name: ' anak a ', age: 12 },
    null,
  ]);
  assert.deepEqual(profiles.map(child => child.id), ['screening-15', 'local-15', 'local-16']);
  assert.equal(profiles[1].screeningId, null);
  assert.equal(profiles[1].report, null);
  assert.equal(foodProfiles([], {}).length, 0);
});
