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

test('Telemu-Setups: Kopien je Strecke und Auto, nur das passende lernt, Stoppen wirkt', () => {
  const dir = mkdtempSync(join(tmpdir(), 'svm-'));
  mkdirSync(join(dir, 'Spa'));
  writeFileSync(join(dir, 'Spa', 'BMW.svm'), bmw, 'latin1');
  writeFileSync(join(dir, 'Spa', '992.svm'), porsche, 'latin1');
  const files = [join('Spa', '992.svm'), join('Spa', 'BMW.svm')];
  const learner = createSetupLearn(join(dir, 'learn.json'), () => dir, (e) => { throw e; });
  const offers = learner.offers(files, 'race');
  assert.deepEqual(offers.map((o) => o.names), [['Telemu_SPA_Porsche_Sonnig.svm', 'Telemu_SPA_Porsche_Regen.svm'], ['Telemu_SPA_BMW_Sonnig.svm', 'Telemu_SPA_BMW_Regen.svm']]);
  assert.equal(readdirSync(join(dir, 'Spa')).length, 2, 'ohne Bestätigung entsteht nichts');
  learner.create(files, [{ folder: 'Spa', car: 'BMW_M4_LMGT3', dry: 'BMW.svm', wet: 'BMW.svm', purpose: 'race' }]);
  assert.equal(readdirSync(join(dir, 'Spa')).length, 4);
  assert.equal(readFileSync(join(dir, 'Spa', 'BMW.svm'), 'latin1'), bmw);
  const [dry, wet] = learner.list().projects;
  const drive = (car: string, extra = {}) => learner.lap('Circuit de Spa-Francorchamps', car, 'GT3', { ...lap, ...extra }, 'practice');
  assert.equal(drive('BMW M4 LMGT3'), 'ready');
  assert.equal(dry.baseLaps.length, 0, 'ohne Bestätigung wird nicht gelernt');
  learner.action(dry.id, 'loaded');
  drive('BMW M4 LMGT3');
  assert.equal(dry.baseLaps.length, 1);
  drive('Porsche 911 GT3 R');
  assert.equal(dry.baseLaps.length, 1, 'anderes Auto lernt nicht mit');
  assert.equal(drive('BMW M4 LMGT3', { wet: 0.5 }), 'ready');
  assert.equal(learner.list().active, wet.id);
  learner.pause(true);
  drive('BMW M4 LMGT3');
  assert.equal(dry.baseLaps.length, 1);
});
