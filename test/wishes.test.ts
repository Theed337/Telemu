import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSetupLearn } from '../src/main/setupLearn.ts';
import { biasDirection, tips, wishKeys } from '../src/core/engine/setupWishes.ts';
import { readParams } from '../src/core/engine/setupCoach.ts';

const car = (bias: string) => ['[GENERAL]', 'Notes=""', 'VehicleClassSetting="BMW_M4_LMGT3 GT3 WEC2025"', '[REARWING]', 'RWSetting=5//0.8', '[SUSPENSION]', 'FrontAntiSwaySetting=2//P2', 'RearAntiSwaySetting=1//P1',
  '[CONTROLS]', `RearBrakeSetting=${bias}`, 'TractionControlMapSetting=5//5', 'TCSlipAngleMapSetting=10//10', ''].join('\r\n');
const base = car('36//48.0:52.0');

test('TC-Startwert: halbe TC aufgerundet, Slip 11, nur GT3', () => {
  const c = { params: readParams(base), offsets: {}, gt3: true, biasDir: 0 as const };
  assert.deepEqual(wishKeys('tcStart', c), { 'CONTROLS.TractionControlMapSetting': -2, 'CONTROLS.TCSlipAngleMapSetting': 1 });
  assert.deepEqual(wishKeys('tcStart', { ...c, gt3: false }), {});
  assert.deepEqual(wishKeys('lockFront', c), {}, 'ohne bekannte Richtung wird nicht geraten');
});
test('Richtung der Bremsbalance nur aus zwei verschiedenen Dateien', () => {
  assert.equal(biasDirection([readParams(base)]), 0);
  assert.equal(biasDirection([readParams(base), readParams(car('34//49.0:51.0'))]), -1);
});
test('Wunsch anlegen, schreiben und zurücknehmen; Quali und Fahrstil', () => {
  const dir = mkdtempSync(join(tmpdir(), 'wish-'));
  mkdirSync(join(dir, 'Spa'));
  writeFileSync(join(dir, 'Spa', 'BMW.svm'), base, 'latin1');
  const l = createSetupLearn(join(dir, 'learn.json'), () => dir, (e) => { throw e; });
  l.create(join('Spa', 'BMW.svm'), 'quali', 'safe');
  const [p] = l.list().projects;
  assert.match(p.out, /_Quali_Sonnig/);
  const file = () => readFileSync(join(dir, 'Spa', p.out), 'latin1');
  assert.match(file(), /RWSetting=6\/\/Telemu/);
  l.wish(p.id, 'pushEntry');
  assert.match(file(), /FrontAntiSwaySetting=1\/\/Telemu/);
  l.unwish(p.id, 1);
  assert.match(file(), /FrontAntiSwaySetting=2\/\/P2/);
  assert.throws(() => l.wish(p.id, 'lockFront'), /err_wish_bias/);
  assert.throws(() => l.wish(p.id, 'kerbs'), /err_wish_none/);
  assert.equal(readFileSync(join(dir, 'Spa', 'BMW.svm'), 'latin1'), base, 'die Vorlage bleibt unberührt');
  assert.equal(readdirSync(join(dir, 'Spa')).length, 3);
});
test('Tipps aus den Runden', () => {
  const lap = { time: 140, valid: true, pit: false, temps: [[90, 90, 90], [90, 90, 90], [80, 80, 80], [80, 80, 80]], abs: 0.7, tc: 0.4, counter: 0, wet: 0, trackC: 20, fuel: 40 };
  assert.deepEqual(tips([lap, lap]).map((x) => x.id), ['tcStart', 'lockFront', 'pushEntry']);
});

test('Regen-Datei wird vorbereitet, Wünsche wandern auf die nächste Strecke', () => {
  const dir = mkdtempSync(join(tmpdir(), 'wish-'));
  mkdirSync(join(dir, 'Spa')); mkdirSync(join(dir, 'Monza'));
  writeFileSync(join(dir, 'Spa', 'BMW.svm'), base, 'latin1'); writeFileSync(join(dir, 'Monza', 'BMW.svm'), base, 'latin1');
  const l = createSetupLearn(join(dir, 'learn.json'), () => dir, (e) => { throw e; });
  l.create(join('Spa', 'BMW.svm'), 'race', 'normal', { rain: true });
  const [dry, wet] = l.list().projects;
  assert.deepEqual([dry.wishes, wet.wishes?.map((w) => w.id)], [undefined, ['rain']]);
  assert.match(readFileSync(join(dir, 'Spa', wet.out), 'latin1'), /TractionControlMapSetting=7\/\/Telemu/);
  assert.doesNotMatch(readFileSync(join(dir, 'Spa', dry.out), 'latin1'), /\d\/\/Telemu/);
  l.wish(dry.id, 'pushExit');
  l.create(join('Monza', 'BMW.svm'), 'race', 'normal', { carry: true });
  assert.deepEqual(l.list().projects[2].wishes?.map((w) => w.id), ['pushExit']);
});

test('Vergleich mit anderen Setups: schreibt nur eine neue Telemu-Datei', () => {
  const dir = mkdtempSync(join(tmpdir(), 'cmp-'));
  mkdirSync(join(dir, 'Spa'));
  const other = base.replace(/RWSetting=\d+/, 'RWSetting=2');
  for (const [n, t] of [['BMW.svm', base], ['a.svm', other], ['b.svm', other]]) writeFileSync(join(dir, 'Spa', n), t, 'latin1');
  const l = createSetupLearn(join(dir, 'learn.json'), () => dir, (e) => { throw e; });
  const mine = join('Spa', 'BMW.svm'), rest = [join('Spa', 'a.svm'), join('Spa', 'b.svm')];
  assert.deepEqual(l.agree(mine, rest).map((a) => a.key), ['REARWING.RWSetting']);
  const out = l.agreeSave(mine, rest);
  assert.match(out, /^Telemu_Spa_.+_Vergleich_/);
  assert.match(readFileSync(join(dir, 'Spa', out), 'latin1'), /RWSetting=2\/\/Telemu/);
  assert.equal(readFileSync(join(dir, 'Spa', 'BMW.svm'), 'latin1'), base);
});
