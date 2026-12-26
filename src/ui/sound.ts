/** Pieptöne bis zum Bremspunkt: vorab auf die Tonuhr gelegt, damit sie nicht ruckeln. */
let ctx: AudioContext | null = null;

/** Alle Töne werden erzeugt, es liegen keine fremden Tondateien bei. */
interface Tone { wave: OscillatorType; warn: number; go: number; len: number; goLen: number; /** klingt aus statt gleichmäßig */ ring?: boolean; /** Kurzschläge je Warnton */ hits?: number; /** Zielfrequenz (gleitend) */ slide?: number }
export const BEEP_STYLES: Record<string, Tone> = {
  classic: { wave: 'sine', warn: 660, go: 1320, len: 0.09, goLen: 0.3 },
  soft: { wave: 'sine', warn: 440, go: 660, len: 0.16, goLen: 0.4, ring: true },
  low: { wave: 'triangle', warn: 260, go: 520, len: 0.12, goLen: 0.35 },
  high: { wave: 'sine', warn: 1100, go: 1760, len: 0.07, goLen: 0.22 },
  digital: { wave: 'square', warn: 880, go: 1760, len: 0.06, goLen: 0.2 },
  pixel: { wave: 'square', warn: 520, go: 780, len: 0.07, goLen: 0.25, slide: 1.5 },
  gong: { wave: 'sine', warn: 587, go: 880, len: 0.3, goLen: 0.7, ring: true },
  radio: { wave: 'triangle', warn: 990, go: 1480, len: 0.05, goLen: 0.18, hits: 2 },
  click: { wave: 'square', warn: 1500, go: 2200, len: 0.015, goLen: 0.05, hits: 3 },
  rising: { wave: 'sawtooth', warn: 400, go: 800, len: 0.1, goLen: 0.32, slide: 1.35 },
};

/** volume 0 … 100 */
export function beeps(seconds: number, volume: number, style = 'classic') {
  if (!(volume > 0)) return;
  ctx ??= new AudioContext();
  // ein schlafender Ton-Ausgang bliebe sonst stumm
  void ctx.resume();
  const tone = BEEP_STYLES[style] ?? BEEP_STYLES.classic;
  // weich ein- und ausblenden (kein Knacken); quadratisch, damit sich leise fein einstellen lässt
  // Rechteck und Sägezahn klingen bei gleichem Pegel lauter
  const loud = 0.5 * (Math.min(100, volume) / 100) ** 2 * (tone.wave === 'square' || tone.wave === 'sawtooth' ? 0.45 : 1);
  for (const before of [1.5, 1, 0.5, 0]) {
    if (seconds - before < 0) continue;
    const hz = before ? tone.warn : tone.go, len = before ? tone.len : tone.goLen;
    for (let h = 0; h < (before ? tone.hits ?? 1 : 1); h++) {
      const osc = ctx.createOscillator(), gain = ctx.createGain(), at = ctx.currentTime + seconds - before + h * (len + 0.03);
      osc.type = tone.wave;
      osc.frequency.setValueAtTime(hz, at);
      if (tone.slide) osc.frequency.linearRampToValueAtTime(hz * tone.slide, at + len);
      const ramp = Math.min(0.01, len / 3);
      gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(loud, at + ramp);
      if (!tone.ring) gain.gain.setValueAtTime(loud, at + len - Math.min(0.02, len / 2));
      gain.gain.linearRampToValueAtTime(0, at + len);
      osc.connect(gain).connect(ctx.destination); osc.start(at); osc.stop(at + len);
    }
  }
}
