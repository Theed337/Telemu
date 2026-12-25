/** TGA lesen (unkomprimiert/RLE, 24/32 Bit) und unkomprimiert mit 32 Bit schreiben, wie LMU es erwartet. */
export interface Image32 { width: number; height: number; data: Uint8ClampedArray<ArrayBuffer> } // RGBA, oben links zuerst

export function encodeTga({ width, height, data }: Image32): Uint8Array {
  const out = new Uint8Array(18 + width * height * 4);
  out[2] = 2;
  out[12] = width & 255; out[13] = width >> 8; out[14] = height & 255; out[15] = height >> 8;
  out[16] = 32; out[17] = 8; // Ursprung unten links, 8 Bit Alpha
  let o = 18;
  for (let y = height - 1; y >= 0; y--) {
    for (let i = y * width * 4, end = i + width * 4; i < end; i += 4) {
      out[o++] = data[i + 2]; out[o++] = data[i + 1]; out[o++] = data[i]; out[o++] = data[i + 3];
    }
  }
  return out;
}

export function decodeTga(b: Uint8Array): Image32 {
  const type = b[2], width = b[12] | (b[13] << 8), height = b[14] | (b[15] << 8), bytes = b[16] / 8;
  if ((type !== 2 && type !== 10) || (bytes !== 3 && bytes !== 4) || b[1] !== 0 || !width || !height || width * height > 8192 * 8192) throw new Error('Dieses TGA-Format wird nicht unterstützt');
  const topDown = (b[17] & 0x20) !== 0;
  const data = new Uint8ClampedArray(width * height * 4);
  let o = 18 + b[0], n = 0;
  const put = (at: number) => {
    const x = n % width, row = Math.floor(n / width), y = topDown ? row : height - 1 - row, i = (y * width + x) * 4;
    data[i] = b[at + 2]; data[i + 1] = b[at + 1]; data[i + 2] = b[at]; data[i + 3] = bytes === 4 ? b[at + 3] : 255;
    n++;
  };
  while (n < width * height) {
    if (o >= b.length) throw new Error('TGA-Datei ist unvollständig');
    if (type === 2) { put(o); o += bytes; continue; }
    const head = b[o++], count = Math.min((head & 127) + 1, width * height - n);
    if (head & 128) { for (let k = 0; k < count; k++) put(o); o += bytes; }
    else for (let k = 0; k < count; k++) { put(o); o += bytes; }
  }
  return { width, height, data };
}
