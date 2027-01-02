import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Traffic } from '../src/core/engine/traffic';
import { haptics, HAPTIC_DEFAULT } from '../src/core/engine/haptics';
import { resultMessage, webhookOk } from '../src/core/discordPost';
import type { Frame } from '../src/core/types';

const frame = (et: number, hyperAt: number, player: object = {}): Frame => ({
  source: 'live', session: { currentET: et, trackLength: 5000 } as never,
  player: { className: 'GT3', lapDist: 1000, speedKmh: 200, inPits: false, gear: 3, rpm: 6000, maxRpm: 8000, wheels: [], ...player } as never,
  cars: [{ id: 7, className: 'Hypercar', lapDist: hyperAt, inPits: false, isPlayer: false } as never],
});

test('schnellere Klasse: warnt nur, wenn sie wirklich näher kommt', () => {
  const t = new Traffic();
  assert.equal(t.update(frame(0, 880)), null);
  const near = t.update(frame(1, 920));
  assert.deepEqual([near?.metres, near?.seconds], [80, 2]);
  assert.equal(t.update(frame(2, 880)), null);
  const slower = new Traffic();
  slower.update(frame(0, 880, { className: 'Hypercar' }));
  assert.equal(slower.update(frame(1, 920, { className: 'Hypercar' })), null);
});

test('Bass-Shaker: Gangwechsel gibt einen Stoß, in der Garage ist es still', () => {
  const first = haptics(null, frame(0, 0), HAPTIC_DEFAULT.fx);
  assert.ok(first.out.engine);
  assert.equal(haptics(first.state, frame(1, 0, { gear: 4 }), HAPTIC_DEFAULT.fx).out.hits.length, 1);
  assert.equal(haptics(first.state, frame(1, 0, { inGarage: true }), HAPTIC_DEFAULT.fx).out.engine, null);
});

test('Discord: nur echte Webhook-Adressen, keine Pings', () => {
  assert.ok(webhookOk('https://discord.com/api/webhooks/123/abc_DEF-1'));
  assert.ok(!webhookOk('https://discord.com.evil.example/api/webhooks/1/a'));
  assert.ok(!webhookOk('http://discord.com/api/webhooks/1/a'));
  const m = resultMessage({ track: '@everyone', className: 'GT3', vehicle: 'x', laps: 3, clean: 2, best: 125.5, before: 126 }, 'de');
  assert.deepEqual(m.allowed_mentions, { parse: [] });
  assert.match(m.content, /2:05\.500 \(−0\.500 s/);
});
