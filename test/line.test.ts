import { widgets } from '../src/ui/widgets';
import test from 'node:test';
import assert from 'node:assert/strict';
import { carView, lineAhead } from '../src/core/engine/line';

test('Ideallinie: voraus liegt oben, rechts bleibt rechts', () => {
  // Fahrt in +z, danach Abbiegen nach +x; wie im Radar ist +x dann rechts
  const ref = Array.from({ length: 200 }, (_, i) => { const d = i * 4;
    return { d, t: i, v: 100, th: d > 400 && d < 440 ? 0.3 : 1, br: d >= 360 && d < 400 ? 0.8 : 0, st: 0, g: 3, rpm: 0, x: d < 400 ? 0 : d - 400, z: Math.min(d, 400) };
  });
  const view = lineAhead(ref, 340, 800)!;
  const pts = carView(view, { x: 0, z: 340 });
  assert.ok(Math.abs(pts[view.here].u) < 3 && Math.abs(pts[view.here].r) < 0.1);
  const far = pts.at(-1)!;
  assert.ok(far.u > 0 && far.r > 20);
  assert.ok(pts.some((p) => p.k === 2) && pts.some((p) => p.k === 1) && pts.some((p) => p.k === 0));
  // ein Auto zwei Meter rechts daneben sieht die Linie links
  assert.ok(carView(view, { x: 2, z: 340 })[view.here].r < -1.5);
});

test('Pfeil-Anzeige zeigt zur Linie, in der Box nichts', () => {
  const at = (x: number, inPits = false) => ({ frame: { player: { x, z: 0, inPits } }, line: { here: 0, points: [{ x: 0, z: 0, k: 0 }, { x: 0, z: 4, k: 0 }] } }) as any;
  // Fahrtrichtung +z: +x ist rechts. Steht das Auto rechts der Linie, muss es nach links.
  assert.match(widgets.offset(at(3), 'de'), /lineoff left.*3 m.*weiter links/);
  assert.match(widgets.offset(at(-3), 'de'), /lineoff right.*weiter rechts/);
  assert.match(widgets.offset(at(0.4), 'de'), /lineoff on/);
  assert.doesNotMatch(widgets.offset(at(3, true), 'de'), /lineoff/);
});
