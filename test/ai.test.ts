import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aiContext } from '../src/core/engine/aiContext';
import { pickModels, askAi, GroqError } from '../src/main/groq';
import sample from '../src/ui/sample.json';

test('KI bekommt eigene Werte, keine Fahrernamen', () => {
  const text = aiContext(sample as any);
  assert.match(text, /spritLiter/);
  assert.ok(!text.includes('Fahrer '), 'keine Namen');
});
test('Groq: Modelle wählen, Limit erkennen, Antwort säubern', async () => {
  const real = globalThis.fetch;
  const reply = (status: number, body: object, headers: Record<string, string> = {}) => { globalThis.fetch = (async () => new Response(JSON.stringify(body), { status, headers })) as typeof fetch; };
  try {
    reply(200, { data: [{ id: 'llama-3.3-70b-versatile' }, { id: 'whisper-large-v3' }] });
    assert.deepEqual(await pickModels('k'), { chat: 'llama-3.3-70b-versatile', hear: 'whisper-large-v3' });
    reply(429, {}, { 'retry-after': '120' });
    await assert.rejects(() => pickModels('k'), (e: GroqError) => e.code === 'limit' && e.waitSec === 120);
    reply(401, {});
    await assert.rejects(() => pickModels('k'), (e: GroqError) => e.code === 'key');
    reply(200, { choices: [{ message: { content: '**Ja.** Box in 3 Runden.' } }] });
    assert.equal(await askAi('k', { chat: 'x', hear: 'y' }, 'q', '{}', 'de'), 'Ja. Box in 3 Runden.');
  } finally { globalThis.fetch = real; }
});
