import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSetupLearn } from '../src/main/setupLearn.ts';
import { carMatches, carOfSetup, folderMatches } from '../src/core/engine/setupNames.ts';

const bmw = '[GENERAL]\r\nNotes=""\r\nVehicleClassSetting="BMW_M4_LMGT3 GT3 WEC2025"\r\n[REARWING]\r\nRWSetting=5//0.8\r\n';
const porsche = bmw.replace('BMW_M4_LMGT3 GT3 WEC2025', 'GT3 Porsche_911_GT3_R_LMGT3 WEC2024');
const lap = { time: 140, valid: true, pit: false, temps: [[80, 85, 89], [89, 85, 80], [80, 85, 89], [89, 85, 80]], abs: 0, tc: 0, counter: 0, wet: 0, trackC: 20, fuel: 40 };

test('Autos und Strecken werden richtig zugeordnet', () => {
  assert.equal(carOfSetup(bmw), 'BMW_M4_LMGT3');
  assert.equal(carOfSetup(porsche), 'Porsche_911_GT3_R_LMGT3');
  assert.ok(carMatches('BMW_M4_LMGT3', 'BMW M4 LMGT3'));
  assert.ok(!carMatches('BMW_M4_LMGT3', 'Porsche 911 GT3 R'));
  assert.ok(!carMatches('BMW_M4_LMGT3', 'Team WRT 2026 #32:LM'));
  assert.ok(folderMatches('Spa', 'Circuit de Spa-Francorchamps'));
  assert.ok(folderMatches('Lemans', 'Circuit de la Sarthe'));
  assert.ok(!folderMatches('Spa', 'Autodromo Nazionale Monza'));
  assert.ok(!folderMatches('Watkins Glen International', 'Watkins Glen Short'));
});

test('Telemu-Setups: zwei Kopien, Lernen ohne Klicks, Standard-Datei, nur das passende Auto', () => {
  const dir = mkdtempSync(join(tmpdir(), 'svm-'));
  mkdirSync(join(dir, 'Spa')); mkdirSync(join(dir, 'Monza'));
  writeFileSync(join(dir, 'Spa', 'BMW.svm'), bmw, 'latin1');
  const learner = createSetupLearn(join(dir, 'learn.json'), () => dir, (e) => { throw e; });
  const name = join('Spa', 'BMW.svm');
  assert.deepEqual(learner.preview(name).names, ['Telemu_SPA_BMW_Sonnig.svm', 'Telemu_SPA_BMW_Regen.svm']);
  assert.equal(readdirSync(join(dir, 'Spa')).length, 1, 'die Vorschau legt nichts an');
  learner.create(name);
  assert.equal(readdirSync(join(dir, 'Spa')).length, 3);
  assert.equal(readFileSync(join(dir, 'Spa', 'BMW.svm'), 'latin1'), bmw);
  const [dry] = learner.list().projects;
  const drive = (car: string, track = 'Circuit de Spa-Francorchamps') => learner.lap(track, car, 'GT3', lap, 'practice');
  for (let i = 0; i < 4; i++) drive('BMW M4 LMGT3');
  assert.equal(dry.status, 'ready', 'nach vier Runden steht die erste Änderung in der Datei');
  drive('BMW M4 LMGT3');
  assert.equal(dry.testLaps.length, 0, 'ohne Garagenbesuch zählt die neue Datei nicht');
  learner.garage(true); learner.garage(false);
  drive('BMW M4 LMGT3');
  assert.equal(dry.status, 'testing');
  assert.equal(dry.testLaps.length, 1);
  assert.equal(drive('BMW M4 LMGT3', 'Autodromo Nazionale Monza'), 'missing');
  learner.wait(true);
  assert.equal(learner.poll(), null);
  writeFileSync(join(dir, 'Monza', 'standard.svm'), bmw, 'latin1');
  assert.equal(learner.poll(), 'created');
  assert.ok(readdirSync(join(dir, 'Monza')).some((n) => /^Telemu_MONZA_BMW_Regen_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}\.svm$/.test(n)));
  // die geänderte Datei ersetzt die alte, und das Protokoll nennt die Werte
  assert.equal(readdirSync(join(dir, 'Spa')).length, 3);
  assert.ok(readdirSync(join(dir, 'Spa')).includes(dry.out));
  assert.equal(dry.log![0].why, 'created');
  assert.ok(dry.log!.at(-1)!.changes.length > 0);
});
