import test from 'node:test';
import assert from 'node:assert/strict';
import { gameScreen, startBounds, visible } from '../src/core/placement';

test('Neue Overlays liegen immer auf dem Bildschirm', () => {
  const main = { x: 0, y: 0, width: 2560, height: 1440 }, second = { x: 2560, y: 0, width: 1920, height: 1080 };
  for (const area of [main, second]) for (let i = 0; i < 80; i++) {
    const b = startBounds('x', i, 520, 520, area);
    assert.ok(b.x >= area.x && b.y >= area.y && b.x + b.width <= area.x + area.width && b.y + b.height <= area.y + area.height, `${i}: ${JSON.stringify(b)}`);
  }
  const line = startBounds('line', 53, 300, 460, main);
  assert.deepEqual(line, { x: 1130, y: 940, width: 300, height: 460 });
  assert.equal(visible({ x: 800, y: 2000, width: 300, height: 460 }, [main, second]), false);
  assert.equal(visible(line, [main]), true);
  assert.equal(gameScreen([{ x: 2564, y: 0, width: 390, height: 360 }, { x: 4115, y: 773, width: 320, height: 230 }], [main, second], main), second);
  assert.equal(gameScreen([], [main, second], main), main);
});
