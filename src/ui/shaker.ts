/** Gibt die Bass-Shaker-Werte als tiefe Töne auf dem gewählten Audiogerät aus. */
import type { HapticOut } from '../core/engine/haptics';

type Voice = { osc: OscillatorNode; gain: GainNode };
let ctx: AudioContext | null = null, device = '', engine: Voice, rumble: Voice;

async function open(id: string) {
  if (!ctx) {
    ctx = new AudioContext();
    const voice = (): Voice => { const osc = ctx!.createOscillator(), gain = ctx!.createGain(); gain.gain.value = 0; osc.connect(gain).connect(ctx!.destination); osc.start(); return { osc, gain }; };
    engine = voice(); rumble = voice();
  }
  if (id !== device) {
    device = id;
    await (ctx as AudioContext & { setSinkId(id: string): Promise<void> }).setSinkId(id === 'default' ? '' : id);
  }
  void ctx.resume();
}

/** volume 0 … 100. Kommen keine neuen Werte mehr, klingt alles von selbst aus. */
export async function shake(out: HapticOut, id: string, volume: number) {
  // verschwundenes Gerät: lieber still als über die Kopfhörer brummen
  try { await open(id); } catch { device = ''; return; }
  const now = ctx!.currentTime, loud = Math.max(0, Math.min(100, volume)) / 100;
  for (const [v, b] of [[engine, out.engine], [rumble, out.rumble]] as const) {
    v.gain.gain.cancelScheduledValues(now);
    if (b) v.osc.frequency.setTargetAtTime(b.hz, now, 0.03);
    v.gain.gain.setTargetAtTime(b ? b.gain * loud : 0, now, 0.02);
    v.gain.gain.setTargetAtTime(0, now + 0.4, 0.05);
  }
  for (const h of out.hits) {
    const osc = ctx!.createOscillator(), gain = ctx!.createGain(), end = now + h.ms / 1000;
    osc.frequency.value = h.hz;
    gain.gain.setValueAtTime(0, now); gain.gain.linearRampToValueAtTime(h.gain * loud, now + 0.008); gain.gain.linearRampToValueAtTime(0, end);
    osc.connect(gain).connect(ctx!.destination); osc.start(now); osc.stop(end);
  }
}
