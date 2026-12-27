/** iRacing lädt car_<Kundennummer>.tga aus Dokumente\iRacing\paint\<Auto>\ : 24 Bit, RLE. */
import { decodeTga, type Image32 } from './tga';

export function encodeTga24({ width, height, data }: Image32): Uint8Array {
  const out: number[] = [0, 0, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0, width & 255, width >> 8, height & 255, height >> 8, 24, 0];
  for (let y = height - 1; y >= 0; y--) {
    const px = (x: number) => { const i = (y * width + x) * 4; return (data[i] << 16) | (data[i + 1] << 8) | data[i + 2]; };
    for (let x = 0; x < width;) {
      let run = 1;
      while (x + run < width && run < 128 && px(x + run) === px(x)) run++;
      if (run > 1) { const c = px(x); out.push(127 + run, c & 255, (c >> 8) & 255, c >> 16); x += run; continue; }
      let raw = 1;
      while (x + raw < width && raw < 128 && !(x + raw + 1 < width && px(x + raw) === px(x + raw + 1))) raw++;
      out.push(raw - 1);
      for (let k = 0; k < raw; k++) { const c = px(x + k); out.push(c & 255, (c >> 8) & 255, c >> 16); }
      x += raw;
    }
  }
  return Uint8Array.from(out);
}

export const toIracing = (tga: Uint8Array) => encodeTga24(decodeTga(tga));
