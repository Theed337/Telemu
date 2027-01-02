import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fmtDown, fmtUp } from '../src/ui/i18n';

test('Vorrat abrunden, Bedarf aufrunden, ohne Rechenreste', () => {
  assert.equal(fmtDown(3.86), '3.8');
  assert.equal(fmtDown(3.7999999), '3.8');
  assert.equal(fmtDown(null), '–');
  assert.equal(fmtUp(12.31), '12.4');
  assert.equal(fmtUp(12.3000001), '12.3');
  assert.equal(fmtUp(0), '0.0');
});
