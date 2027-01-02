import assert from 'node:assert/strict';
import { test } from 'node:test';
import { freeSetupName } from '../src/core/engine/setupImport';

test('Setup einsortieren ohne zu überschreiben', () => {
  assert.equal(freeSetupName('C:\\Downloads\\Spa Race.svm', []), 'Spa Race.svm');
  assert.equal(freeSetupName('a.svm', ['A.svm']), 'a (2).svm');
  assert.equal(freeSetupName('x.exe', []), null);
  assert.equal(freeSetupName('../..\\böse|name.svm', []), 'böse_name.svm');
});
