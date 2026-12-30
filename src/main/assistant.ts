/** Freie Fragen: Schlüssel, Modelle, Limit und der Weg von der Aufnahme zur Antwort. */
import { readFileSync, rmSync } from 'node:fs';
import { askAi, pickModels, transcribe, GroqError, type Models } from './groq';

export interface AiStatus { keySet: boolean; waiting: boolean; error?: 'key' | 'limit' | 'net' | 'other' | 'clipboard' | 'store'; limitUntil: number; last?: { q: string; a: string; at: number } }

export class Assistant {
  private models: Models | null = null;
  private limitUntil = 0;
  private error?: AiStatus['error'];
  private last?: AiStatus['last'];
  private busy = false;
  constructor(private key: () => string) {}

  status(waiting: boolean): AiStatus { return { keySet: !!this.key(), waiting, error: this.error, limitUntil: this.limitUntil > Date.now() ? this.limitUntil : 0, last: this.last }; }
  fail(code: AiStatus['error']) { this.error = code; }
  reset() { this.models = null; this.limitUntil = 0; this.error = undefined; }

  async check(key: string) { this.models = await pickModels(key); this.error = undefined; this.limitUntil = 0; }

  /** Liefert die gesprochene Antwort oder den Schlüssel eines festen Hinweistexts. */
  async answer(input: { wav?: string; text?: string }, context: () => string, lang: 'de' | 'en', wake: string): Promise<{ text?: string; note?: string }> {
    const key = this.key();
    try {
      if (!key) return { note: 'ai_nokey' };
      if (this.limitUntil > Date.now()) return { note: 'ai_limit' };
      if (this.busy) return {};
      this.busy = true;
      try {
        this.models ??= await pickModels(key);
        let q = input.text ?? '';
        if (input.wav) {
          q = await transcribe(key, this.models, readFileSync(input.wav), lang, wake);
          // der Aktivierungsspruch steht mit in der Aufnahme
          q = q.replace(new RegExp(`^\\W*(hey|hei)?\\W*${wake.replace(/^hey\s+/i, '').replace(/[^\p{L}\p{N} ]/gu, '')}\\W*`, 'iu'), '').trim();
        }
        if (q.length < 3) return { note: 'ai_unclear' };
        const a = await askAi(key, this.models, q, context(), lang);
        this.error = undefined;
        this.last = { q, a, at: Date.now() };
        return { text: a };
      } finally { this.busy = false; }
    } catch (e) {
      const code = e instanceof GroqError ? e.code : 'other';
      this.error = code;
      if (e instanceof GroqError && code === 'limit') this.limitUntil = Date.now() + e.waitSec * 1000;
      return { note: 'ai_' + code };
    } finally { if (input.wav) rmSync(input.wav, { force: true }); }
  }
}
