/** Pieptöne bis zum Bremspunkt: vorab auf die Tonuhr gelegt, damit sie nicht ruckeln. */
let ctx: AudioContext | null = null;
export function beeps(seconds: number) {
  ctx ??= new AudioContext();
  // ein schlafender Ton-Ausgang bliebe sonst stumm
  void ctx.resume();
  for (const [before, hz, len] of [[1.5, 660, 0.09], [1, 660, 0.09], [0.5, 660, 0.09], [0, 1320, 0.3]]) {
    if (seconds - before < 0) continue;
    const osc = ctx.createOscillator(), gain = ctx.createGain(), at = ctx.currentTime + seconds - before;
    osc.type = 'square'; osc.frequency.value = hz; gain.gain.value = 0.25;
    osc.connect(gain).connect(ctx.destination); osc.start(at); osc.stop(at + len);
  }
}
