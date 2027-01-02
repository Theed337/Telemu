import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseChangelog } from '../src/core/changelog';

test('Überschriften mit Titel, Doppelpunkt und Punkten', () => {
  const got = parseChangelog('# Änderungen\n\n**Neu in 1.2.0 – Licht:** Text.\n\n**Neu in 1.1.0 – alles neu**\n- eins\n- zwei\n');
  assert.deepEqual(got, [{ version: '1.2.0', title: 'Licht', text: ['Text.'], points: [] }, { version: '1.1.0', title: 'alles neu', text: [], points: ['eins', 'zwei'] }]);
});

test('die laufende Version steht im Änderungstext ganz oben', () => {
  const list = parseChangelog(readFileSync('docs/AENDERUNGEN.md', 'utf8'));
  assert.equal(list[0].version, JSON.parse(readFileSync('package.json', 'utf8')).version);
  assert.equal(list.length, (readFileSync('docs/AENDERUNGEN.md', 'utf8').match(/^\*\*Neu in /gm) ?? []).length);
});
