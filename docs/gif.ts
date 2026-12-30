// Writes an animated GIF: at most 200 colors for each picture, no packages. Only for the picture in the README.
export type Frame = { w: number; h: number; rgba: Uint8Array; ms: number };

/** Splits the colors of a picture into boxes until there are enough, and gives each pixel the average of its box. */
function reduce(rgba: Uint8Array, most: number) {
  const count = new Map<number, number>(); for (let i = 0; i < rgba.length; i += 4) { const c = rgba[i]! << 16 | rgba[i + 1]! << 8 | rgba[i + 2]!; count.set(c, (count.get(c) || 0) + 1); }
  type Box = { all: [number, number][]; side: number; size: number };
  const box = (all: [number, number][]): Box => { let side = 16, wide = -1, n = 0; for (const s of [16, 8, 0]) { let lo = 255, hi = 0; for (const [c] of all) { const v = c >> s & 255; if (v < lo) lo = v; if (v > hi) hi = v; } if (hi - lo > wide) { wide = hi - lo; side = s; } } for (const [, k] of all) n += k; return { all, side, size: wide * Math.sqrt(n) }; };
  const boxes = [box([...count])];
  while (boxes.length < most) {
    let at = 0; boxes.forEach((b, i) => { if (b.size > boxes[at]!.size) at = i; }); const b = boxes[at]!; if (b.size <= 0) break;
    b.all.sort((x, y) => (x[0] >> b.side & 255) - (y[0] >> b.side & 255)); const half = b.all.reduce((n, [, k]) => n + k, 0) / 2; let n = 0, cut = 0; while (cut < b.all.length - 1 && (n += b.all[cut]![1]) < half) cut++; cut = Math.max(1, Math.min(b.all.length - 1, cut));
    boxes.splice(at, 1, box(b.all.slice(0, cut)), box(b.all.slice(cut)));
  }
  const table = new Uint8Array(768), index = new Map<number, number>(); boxes.forEach((b, i) => { const sum = [0, 0, 0]; let n = 0; for (const [c, k] of b.all) { index.set(c, i); n += k; for (const j of [0, 1, 2]) sum[j]! += (c >> (16 - 8 * j) & 255) * k; } for (const j of [0, 1, 2]) table[i * 3 + j] = Math.round(sum[j]! / n); });
  const px = new Uint8Array(rgba.length / 4); for (let i = 0; i < px.length; i++) px[i] = index.get(rgba[i * 4]! << 16 | rgba[i * 4 + 1]! << 8 | rgba[i * 4 + 2]!)!; return { table, px };
}
function lzw(px: Uint8Array): number[] {
  const out: number[] = []; let bits = 0, have = 0, size = 9, next = 258, seen = new Map<number, number>(); const put = (c: number) => { bits |= c << have; have += size; while (have >= 8) { out.push(bits & 255); bits >>>= 8; have -= 8; } };
  put(256); let was = px[0]!; for (let i = 1; i < px.length; i++) { const p = px[i]!, key = was << 8 | p, code = seen.get(key); if (code !== undefined) { was = code; continue; } put(was); if (next === 4096) { put(256); size = 9; next = 258; seen = new Map(); } else { if (next === 1 << size) size++; seen.set(key, next++); } was = p; }
  put(was); put(257); if (have) out.push(bits & 255); return out;
}
export function gif(frames: Frame[]): Buffer {
  const { w, h } = frames[0]!, two = (n: number) => [n & 255, n >> 8], out: Buffer[] = [Buffer.from('GIF89a'), Buffer.from([...two(w), ...two(h), 0x70, 0, 0, 0x21, 0xff, 11, ...Buffer.from('NETSCAPE2.0'), 3, 1, 0, 0, 0])];
  for (const f of frames) { const { table, px } = reduce(f.rgba, 200), data = lzw(px); out.push(Buffer.from([0x21, 0xf9, 4, 4, ...two(f.ms / 10), 0, 0, 0x2c, 0, 0, 0, 0, ...two(w), ...two(h), 0x87]), Buffer.from(table), Buffer.from([8])); for (let i = 0; i < data.length; i += 255) { const part = data.slice(i, i + 255); out.push(Buffer.from([part.length, ...part])); } out.push(Buffer.from([0])); }
  return Buffer.concat([...out, Buffer.from([0x3b])]);
}
