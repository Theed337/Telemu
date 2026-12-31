import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { consistency } from '../src/core/engine/consistency';
import { scatter } from '../src/core/engine/report';
import { WarmUp } from '../src/core/engine/warmup';
import { writeBackup, stageRestore, applyRestore } from '../src/main/backupFile';
import type { Player, Sample } from '../src/core/types';

const lap = (brakeAt: number): Sample[] => Array.from({ length: 201 }, (_, i) => {
  const d = i * 5;
  return { d, t: d / 50, v: d < 300 ? 250 : d < 400 ? 250 - (d - 300) * 1.9 : 60 + (d - 400) * 0.4, th: d < brakeAt || d >= 420 ? 1 : 0, br: d >= brakeAt && d < 380 ? 0.9 : 0, st: 0, g: 3, rpm: 6000, x: d, z: 0 };
});

test('Konstanz: wechselnde Bremspunkte ergeben eine Streuung', () => {
  const [c] = consistency(lap(300), [lap(280), lap(300), lap(320)]);
  assert.equal(c.laps, 3);
  assert.ok(c.spread >= 14 && c.spread <= 18);
  assert.equal(scatter([100, 101]), null);
  assert.equal(scatter([100, 100, 100, 140]), 0);
});

test('Aufwärmhilfe meldet erst nach der Ausfahrt und nur einmal', () => {
  const player = (inPits: boolean, temp: number) => ({ inPits, wheels: Array(4).fill({ optimalC: 85, coreC: temp, tempC: temp, brakeC: 400 }) }) as unknown as Player;
  const w = new WarmUp();
  assert.equal(w.update(player(false, 85), 1000), 0);
  w.update(player(true, 40), 2000);
  assert.equal(w.update(player(false, 60), 3000), 0);
  assert.equal(w.update(player(false, 80), 30_000), 30_000);
  assert.equal(w.update(player(false, 90), 40_000), 30_000);
});

test('Sicherung: Daten kommen zurück, Schlüssel und fremde Pfade nicht', () => {
  const a = mkdtempSync(join(tmpdir(), 'bk-a-')), b = mkdtempSync(join(tmpdir(), 'bk-b-'));
  writeFileSync(join(a, 'db'), 'runden');
  writeFileSync(join(a, 'settings.json'), JSON.stringify({ lang: 'de', aiKey: 'geheim', relay: 'x' }));
  mkdirSync(join(a, 'liveries'));
  writeFileSync(join(a, 'liveries', 'a.json'), '{}');
  const file = join(a, 'x.telemu-backup');
  writeBackup(a, join(a, 'db'), file);
  writeFileSync(join(b, 'telemu.sqlite'), 'alt');
  stageRestore(b, file);
  assert.equal(applyRestore(b), true);
  assert.equal(readFileSync(join(b, 'telemu.sqlite'), 'utf8'), 'runden');
  assert.deepEqual(JSON.parse(readFileSync(join(b, 'settings.json'), 'utf8')), { lang: 'de', aiKey: '' });
  assert.equal(readFileSync(join(b, 'restore-previous', 'telemu.sqlite'), 'utf8'), 'alt');
  assert.ok(existsSync(join(b, 'liveries', 'a.json')));
  writeFileSync(file, gzipSync(JSON.stringify({ telemu: 'backup', files: { 'telemu.sqlite': '', '../boese.txt': '' } })));
  stageRestore(b, file);
  assert.equal(existsSync(join(b, 'boese.txt')), false);
});
