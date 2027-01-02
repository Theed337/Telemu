import { test } from 'node:test';
import assert from 'node:assert/strict';
import { achievements, periods, recap } from '../src/core/engine/recap';
import type { ProfileLap } from '../src/core/engine/profile';

const lap = (sessionId: number, started: string, time: number, more: Partial<ProfileLap> = {}): ProfileLap =>
  ({ sessionId, started, track: 'Imola', className: 'GT3', vehicle: 'BMW', trackLength: 4909, time, valid: true, pit: false, ...more });
const laps = [
  ...Array.from({ length: 12 }, (_, i) => lap(1, '2026-12-30T19:00:00', 112 - i * 0.05)),
  ...Array.from({ length: 10 }, (_, i) => lap(2, '2026-12-31T20:00:00', 108 + i * 0.02)),
  lap(3, '2027-01-01T18:00:00', 107, { track: 'Monza' }),
];

test('Rückblick je Zeitraum', () => {
  assert.deepEqual(periods(laps), ['2027', '2026', '2027-01', '2026-12', 'all']);
  const y = recap(laps, '2026');
  assert.equal(y.laps, 22);
  assert.equal(y.topTrack!.name, 'Imola');
  assert.equal(y.bigDay!.date, '2026-12-30');
  assert.ok(Math.abs(y.improved!.gain - (112 - 11 * 0.05 - 108)) < 1e-6);
  assert.equal(y.month, 12);
  assert.equal(y.type, 'evening');
  assert.equal(recap(laps, '2025').laps, 0);
});

test('Erfolge mit Datum und Fortschritt', () => {
  const a = achievements(laps, [{ id: 2, started: '2026-12-31T20:00:00', track: 'Imola', type: 'race', vehicle: 'BMW', classPlace: 2, source: 'live' }]);
  const get = (id: string, tier = 1) => a.find((x) => x.id === id && x.tier === tier)!;
  assert.equal(get('laps').done, '2026-12-30');
  assert.equal(get('laps', 2).done, null);
  assert.equal(get('laps', 2).value, 23);
  assert.equal(get('clean', 2).done, '2026-12-31');
  assert.equal(get('steady', 3).done, '2026-12-30');
  assert.equal(get('faster').done, '2026-12-31');
  assert.equal(get('streak').done, '2027-01-01');
  assert.equal(get('podium').done, '2026-12-31');
  assert.equal(get('win').done, null);
});
