/** Online-KI (Groq) mit dem eigenen kostenlosen Schlüssel des Nutzers. */
const BASE = 'https://api.groq.com/openai/v1';
const CHAT = ['openai/gpt-oss-20b', 'llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'openai/gpt-oss-120b'];
const HEAR = ['whisper-large-v3-turbo', 'whisper-large-v3'];

export class GroqError extends Error {
  constructor(public code: 'key' | 'limit' | 'net' | 'other', public waitSec = 0) { super(code); }
}
export interface Models { chat: string; hear: string }

async function call(key: string, path: string, init: RequestInit = {}): Promise<any> {
  let res: Response;
  try { res = await fetch(BASE + path, { ...init, headers: { Authorization: `Bearer ${key}`, ...(init.headers ?? {}) }, signal: AbortSignal.timeout(12000) }); }
  catch { throw new GroqError('net'); }
  if (res.status === 401 || res.status === 403) throw new GroqError('key');
  if (res.status === 429) throw new GroqError('limit', Number(res.headers.get('retry-after')) || 60);
  if (!res.ok) throw new GroqError('other');
  return res.json();
}

/** Prüft den Schlüssel und wählt die Modelle selbst aus. */
export async function pickModels(key: string): Promise<Models> {
  const ids: string[] = ((await call(key, '/models')).data ?? []).map((m: any) => m.id);
  const chat = CHAT.find((m) => ids.includes(m)), hear = HEAR.find((m) => ids.includes(m));
  if (!chat || !hear) throw new GroqError('other');
  return { chat, hear };
}

export async function transcribe(key: string, models: Models, wav: Uint8Array, lang: 'de' | 'en', wake: string): Promise<string> {
  const form = new FormData();
  form.set('file', new Blob([new Uint8Array(wav)], { type: 'audio/wav' }), 'frage.wav');
  form.set('model', models.hear);
  form.set('language', lang);
  form.set('prompt', `${wake}. Sim-Racing: Sprit, Box, Reifen, Kurve, Stint.`);
  return String((await call(key, '/audio/transcriptions', { method: 'POST', body: form })).text ?? '').trim();
}

export async function askAi(key: string, models: Models, question: string, context: string, lang: 'de' | 'en'): Promise<string> {
  const system = lang === 'de'
    ? 'Du bist der Renningenieur im Ohr eines Sim-Rennfahrers. Antworte auf Deutsch in höchstens zwei kurzen gesprochenen Sätzen, ohne Aufzählungen und Sonderzeichen. Zahlen nur aus den Daten verwenden. Fehlt ein Wert, sage das. Erfinde nichts.'
    : 'You are the race engineer of a sim racing driver. Answer in at most two short spoken sentences, no lists or symbols. Use numbers only from the data. If a value is missing, say so. Invent nothing.';
  const json = await call(key, '/chat/completions', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: models.chat, temperature: 0.3, max_completion_tokens: 600, ...(models.chat.includes('gpt-oss') ? { reasoning_effort: 'low' } : {}),
      messages: [{ role: 'system', content: system }, { role: 'user', content: `Daten: ${context}\n\nFrage: ${question}` }],
    }),
  });
  const text = String(json.choices?.[0]?.message?.content ?? '').replace(/[*_#`]/g, '').trim();
  if (!text) throw new GroqError('other');
  return text.slice(0, 400);
}
