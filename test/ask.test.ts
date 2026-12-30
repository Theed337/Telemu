import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answer, lapWords, ASK_PHRASES, type AskId } from '../src/core/engine/ask';
import { t } from '../src/ui/i18n';
import sample from '../src/ui/sample.json';

test('Jede Frage hat eine Antwort mit Text in beiden Sprachen', () => {
  for (const lang of ['de', 'en'] as const) for (const id of Object.keys(ASK_PHRASES) as AskId[]) {
    const a = answer(id, sample as any, lang);
    const text = t(lang, a.key, a.values);
    assert.notEqual(text, a.key, id);
    assert.ok(!/\{\d\}|undefined|NaN/.test(text), `${id}: ${text}`);
  }
});
test('Ohne Spiel wird nichts erfunden', () => {
  assert.equal(answer('fuel', { frame: {} } as any, 'de').key, 'ans_offline');
  assert.equal(lapWords(109.02, 'de'), '1 Minute 49,0');
});
