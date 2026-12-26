/** Eingaberegister (HID) von Lenkrädern und Pedalen lesen: alle Knöpfe (bis 128), nicht nur 32. */
export interface HidItem {
  isConstant?: boolean; isRange?: boolean; usages?: number[]; usageMinimum?: number; usageMaximum?: number;
  reportSize?: number; reportCount?: number; logicalMinimum?: number; logicalMaximum?: number;
}
export interface HidReport { reportId?: number; items?: HidItem[] }
export interface HidState { axes: number[]; buttons: boolean[] }

/** Liest ein Bitfeld, niederwertigstes Bit zuerst */
function bits(data: DataView, at: number, size: number): number {
  let v = 0;
  for (let i = 0; i < size && i < 32; i++) if ((at + i) >> 3 < data.byteLength && data.getUint8((at + i) >> 3) & (1 << ((at + i) & 7))) v += 2 ** i;
  return v;
}

/** Überträgt einen Bericht in den Zustand. Achsen: X, Y, Z, Rx, Ry, Rz, Schieber 1, Schieber 2, je −1 … 1. */
export function readReport(report: HidReport, data: DataView, state: HidState): void {
  let at = 0, slider = 6;
  for (const item of report.items ?? []) {
    const size = item.reportSize ?? 0, count = item.reportCount ?? 0;
    if (!item.isConstant) for (let k = 0; k < count; k++) {
      const usage = item.isRange ? (item.usageMinimum ?? 0) + k : item.usages?.[k] ?? item.usages?.[item.usages.length - 1] ?? 0;
      const page = usage >>> 16, id = usage & 0xffff, raw = bits(data, at + k * size, size);
      if (page === 0x09 && size === 1) { if (id >= 1 && id <= 128) state.buttons[id - 1] = raw === 1; }
      else if (page === 0x01 && id >= 0x30 && id <= 0x37) {
        const n = id < 0x36 ? id - 0x30 : slider++;
        if (n > 7) continue;
        const min = item.logicalMinimum ?? 0;
        let max = item.logicalMaximum ?? 0;
        // manche Geräte melden das Maximum vorzeichenbehaftet (65535 erscheint als −1)
        if (max <= min) max = 2 ** size - 1;
        const v = min < 0 && raw >= 2 ** (size - 1) ? raw - 2 ** size : raw;
        state.axes[n] = Math.min(1, Math.max(-1, ((v - min) / (max - min)) * 2 - 1));
      }
    }
    at += size * count;
  }
}
