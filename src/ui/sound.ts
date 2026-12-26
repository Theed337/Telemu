/** Pieptöne bis zum Bremspunkt: vorab auf die Tonuhr gelegt, damit sie nicht ruckeln. */
let ctx: AudioContext | null = null;
/** volume 0 … 100 */
export function beeps(seconds: number, volume: number) {
  if (!(volume > 0)) return;
  ctx ??= new AudioContext();
  // ein schlafender Ton-Ausgang bliebe sonst stumm
  void ctx.resume();
  for (const [before, hz, len] of [[1.5, 660, 0.09], [1, 660, 0.09], [0.5, 660, 0.09], [0, 1320, 0.3]]) {
    if (seconds - before < 0) continue;
    const osc = ctx.createOscillator(), gain = ctx.createGain(), at = ctx.currentTime + seconds - before;
    osc.frequency.value = hz;
    // weich ein- und ausblenden (kein Knacken); quadratisch, damit sich leise fein einstellen lässt
    const loud = 0.5 * (Math.min(100, volume) / 100) ** 2;
    gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(loud, at + 0.01); gain.gain.setValueAtTime(loud, at + len - 0.02); gain.gain.linearRampToValueAtTime(0, at + len);
    osc.connect(gain).connect(ctx.destination); osc.start(at); osc.stop(at + len);
  }
}
