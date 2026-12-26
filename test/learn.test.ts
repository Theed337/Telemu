import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSetupLearn } from '../src/main/setupLearn.ts';

test('Telemu-Setup: eigene Datei anlegen, Vorlage bleibt, neue Session muss bestätigt werden', () => {
  const dir = mkdtempSync(join(tmpdir(), 'svm-'));
  mkdirSync(join(dir, 'Spa'));
  const base = '[GENERAL]\r\nNotes=""\r\n[REARWING]\r\nRWSetting=5//0.8\r\n';
  writeFileSync(join(dir, 'Spa', 'BMW.svm'), base, 'latin1');
  const learner = createSetupLearn(join(dir, 'learn.json'), () => dir, (e) => { throw e; });
  learner.create(join('Spa', 'BMW.svm'), 'race');
  const p = learner.list().projects[0];
  assert.equal(p.out, 'Telemu BMW Rennen.svm');
  assert.match(readFileSync(join(dir, 'Spa', p.out), 'latin1'), /Notes="Telemu"/);
  assert.equal(readFileSync(join(dir, 'Spa', 'BMW.svm'), 'latin1'), base);
  const lap = { time: 140, valid: true, pit: false, temps: [[80, 85, 89], [89, 85, 80], [80, 85, 89], [89, 85, 80]], abs: 0, tc: 0, counter: 0, wet: 0, trackC: 20, fuel: 40 };
  assert.equal(learner.lap('Spa', 'GT3', lap, 'practice'), null);
  assert.equal(learner.lap('Spa', 'GT3', lap, 'race'), 'ready');
  assert.equal(p.status, 'ready');
});
