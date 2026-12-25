/** Überbrückt kurze Aussetzer: Das Spiel schreibt, während gelesen wird, oder wechselt die Ansicht.
 *  Ohne das springt die Oberfläche für einen Augenblick auf „keine Daten“. */
import type { Frame } from '../types';

export class FrameHold {
  private good: Frame | null = null; private at = 0;
  private readonly ms: number;
  constructor(ms = 2500) { this.ms = ms; }
  pass(f: Frame | null, now = Date.now()): Frame | null {
    if (f?.session && f.player) { this.good = f; this.at = now; return f; }
    return this.good && now - this.at < this.ms ? this.good : f;
  }
}
