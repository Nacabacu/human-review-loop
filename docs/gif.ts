// Writes an animated GIF without packages. Only for the animation in the README.
export type Frame = { w: number; h: number; rgba: Uint8Array; ms: number };

/** Splits the colors into boxes until there are enough. Each color becomes the average of its box. */
function reduce(count: Map<number, number>, most: number) {
  type Box = { all: [number, number][]; side: number; size: number };
  const box = (all: [number, number][]): Box => { let side = 16, wide = -1, n = 0; for (const s of [16, 8, 0]) { let lo = 255, hi = 0; for (const [c] of all) { const v = c >> s & 255; if (v < lo) lo = v; if (v > hi) hi = v; } if (hi - lo > wide) { wide = hi - lo; side = s; } } for (const [, k] of all) n += k; return { all, side, size: wide * Math.sqrt(n) }; };
  const boxes = [box([...count])];
  while (boxes.length < most) {
    let at = 0; boxes.forEach((b, i) => { if (b.size > boxes[at]!.size) at = i; }); const b = boxes[at]!; if (b.size <= 0) break;
    b.all.sort((x, y) => (x[0] >> b.side & 255) - (y[0] >> b.side & 255)); const half = b.all.reduce((n, [, k]) => n + k, 0) / 2; let n = 0, cut = 0; while (cut < b.all.length - 1 && (n += b.all[cut]![1]) < half) cut++; cut = Math.max(1, Math.min(b.all.length - 1, cut));
    boxes.splice(at, 1, box(b.all.slice(0, cut)), box(b.all.slice(cut)));
  }
  const table = new Uint8Array(768), index = new Map<number, number>(); boxes.forEach((b, i) => { const sum = [0, 0, 0]; let n = 0; for (const [c, k] of b.all) { index.set(c, i); n += k; for (const j of [0, 1, 2]) sum[j]! += (c >> (16 - 8 * j) & 255) * k; } for (const j of [0, 1, 2]) table[i * 3 + j] = Math.round(sum[j]! / n); });
  return { table, index };
}
function lzw(px: Uint8Array): number[] {
  const out: number[] = []; let bits = 0, have = 0, size = 9, next = 258, seen = new Map<number, number>(); const put = (c: number) => { bits |= c << have; have += size; while (have >= 8) { out.push(bits & 255); bits >>>= 8; have -= 8; } };
  put(256); let was = px[0]!; for (let i = 1; i < px.length; i++) { const p = px[i]!, key = was << 8 | p, code = seen.get(key); if (code !== undefined) { was = code; continue; } put(was); if (next === 4096) { put(256); size = 9; next = 258; seen = new Map(); } else { if (next === 1 << size) size++; seen.set(key, next++); } was = p; }
  put(was); put(257); if (have) out.push(bits & 255); return out;
}
/** One list of 255 colors for all pictures. Each picture holds only what has changed since the one before, so small movements cost little. */
export function moving(frames: Frame[]): Buffer {
  const { w, h } = frames[0]!, two = (n: number) => [n & 255, n >> 8], none = 255;
  // the colors: from some of the pictures, and rare ones count too, or a small button would lose its own
  const count = new Map<number, number>(), step = Math.max(1, Math.floor(frames.length / 120)); for (let f = 0; f < frames.length; f += step) { const { rgba } = frames[f]!; for (let i = 0; i < rgba.length; i += 4) { const c = rgba[i]! << 16 | rgba[i + 1]! << 8 | rgba[i + 2]!; count.set(c, (count.get(c) || 0) + 1); } }
  // the most frequent ones stay exactly as they are, so plain areas don't get a tint
  const all = [...count].sort((x, y) => y[1] - x[1]), kept = all.slice(0, 64), rest = reduce(new Map(all.slice(64).map(([c, k]) => [c, Math.sqrt(k)])), 191), table = new Uint8Array(768), index = new Map<number, number>(); kept.forEach(([c], i) => { index.set(c, i); table.set([c >> 16, c >> 8 & 255, c & 255], i * 3); });
  table.set(rest.table.subarray(0, 191 * 3), kept.length * 3); let colors = kept.length; for (const [c, i] of rest.index) { index.set(c, i + kept.length); if (i + kept.length >= colors) colors = i + kept.length + 1; }
  const find = (c: number) => { let at = index.get(c); if (at === undefined) { let best = Infinity; at = 0; for (let i = 0; i < colors; i++) { const r = table[i * 3]! - (c >> 16), g = table[i * 3 + 1]! - (c >> 8 & 255), b = table[i * 3 + 2]! - (c & 255), d = r * r * 2 + g * g * 4 + b * b * 3; if (d < best) { best = d; at = i; } } index.set(c, at); } return at; };
  const out: Buffer[] = [Buffer.from('GIF89a'), Buffer.from([...two(w), ...two(h), 0xf7, 0, 0]), Buffer.from(table), Buffer.from([0x21, 0xff, 11, ...Buffer.from('NETSCAPE2.0'), 3, 1, 0, 0, 0])]; let was: Uint8Array | null = null;
  for (const f of frames) {
    const px = new Uint8Array(w * h); for (let i = 0; i < px.length; i++) px[i] = find(f.rgba[i * 4]! << 16 | f.rgba[i * 4 + 1]! << 8 | f.rgba[i * 4 + 2]!);
    let x0 = 0, y0 = 0, x1 = w - 1, y1 = h - 1; if (was) { x0 = w; y0 = h; x1 = y1 = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[y * w + x] !== was[y * w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; } if (x1 < 0) x0 = y0 = x1 = y1 = 0; }
    const pw = x1 - x0 + 1, ph = y1 - y0 + 1, part = new Uint8Array(pw * ph); for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) { const i = (y + y0) * w + x + x0; part[y * pw + x] = was && was[i] === px[i] ? none : px[i]!; }
    const data = lzw(part); out.push(Buffer.from([0x21, 0xf9, 4, 5, ...two(Math.round(f.ms / 10)), none, 0, 0x2c, ...two(x0), ...two(y0), ...two(pw), ...two(ph), 0, 8])); for (let i = 0; i < data.length; i += 255) { const piece = data.slice(i, i + 255); out.push(Buffer.from([piece.length, ...piece])); } out.push(Buffer.from([0])); was = px;
  }
  return Buffer.concat([...out, Buffer.from([0x3b])]);
}
