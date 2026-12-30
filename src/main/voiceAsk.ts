/** Startet und beendet den Zuhörer (PowerShell mit der Windows-Spracherkennung). */
import { spawn, type ChildProcess } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ASK_PHRASES, type AskId } from '../core/engine/ask';
import { VOICE_SCRIPT } from './voiceScript';

export interface VoiceStatus { state: 'off' | 'starting' | 'ready' | 'error'; error?: string; heard?: { what: string; conf: number; at: number } }

export class VoiceAsk {
  status: VoiceStatus = { state: 'off' };
  private child: ChildProcess | null = null;
  private key = '';
  constructor(private dir: string, private onEvent: (id: AskId | 'wake') => void, private onFree: (wav: string) => void) {}

  /** Nur neu starten, wenn sich Schalter, Sprache oder Aktivierungsspruch ändern. */
  apply(on: boolean, lang: 'de' | 'en', wake: string, free: boolean) {
    const key = on && process.platform === 'win32' ? `${lang}|${wake}|${free}` : '';
    if (key === this.key) return;
    this.stop();
    this.key = key;
    if (!key) return;
    this.status = { state: 'starting' };
    const script = join(this.dir, 'voice-listener.ps1'), config = join(this.dir, 'voice-listener.json');
    writeFileSync(script, '\ufeff' + VOICE_SCRIPT);
    writeFileSync(config, JSON.stringify({ lang, free, wake: wake.trim() || 'Hey Telemu', questions: Object.entries(ASK_PHRASES).map(([id, p]) => ({ id, phrases: p[lang] })) }));
    const child = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, '-Config', config, '-ParentId', String(process.pid)], { windowsHide: true });
    this.child = child;
    let rest = '';
    child.stdout!.on('data', (d) => {
      const lines = (rest + d.toString()).split(/\r?\n/);
      rest = lines.pop()!;
      for (const line of lines) if (this.child === child) this.read(line);
    });
    child.on('error', (e) => { if (this.child === child) this.status = { state: 'error', error: e.message }; });
    child.on('exit', () => { if (this.child === child && this.status.state !== 'error') this.status = { state: 'error', error: 'stopped' }; });
  }

  private read(line: string) {
    const [type, a, b] = line.trim().split(' ');
    const heard = (what: string, conf: string) => { this.status = { ...this.status, heard: { what, conf: Number(conf), at: Date.now() } }; };
    if (type === 'ready') this.status = { state: 'ready' };
    else if (type === 'error') this.status = { state: 'error', error: line.trim().slice(6) };
    else if (type === 'wake') { heard('wake', a); this.onEvent('wake'); }
    else if (type === 'ask' && a in ASK_PHRASES) { heard(a, b); this.onEvent(a as AskId); }
    else if (type === 'free') { heard('free', a); this.onFree(line.trim().split(' ').slice(2).join(' ')); }
    else if (type === 'low') heard('low', a);
  }

  stop() { const c = this.child; this.child = null; this.key = ''; c?.kill(); this.status = { state: 'off' }; }
}
