// Reads PNG files and says whether two of them look the same. No packages and no browser.
import { inflateSync } from 'node:zlib';

export type Pixels = { width: number; height: number; data: Uint8Array };
const SIGNATURE = '89504e470d0a1a0a';
export const isPng = (b: Buffer): boolean => b.subarray(0, 8).toString('hex') === SIGNATURE;

/** The pixels as RGBA. Null for what this small reader does not know: interlaced, moving or broken files. */
export function readPng(b: Buffer): Pixels | null {
  if (!isPng(b)) return null;
  let at = 8, width = 0, height = 0, depth = 0, kind = 0, palette: Buffer | null = null, clear: Buffer | null = null; const parts: Buffer[] = [];
  while (at + 8 <= b.length) {
    const size = b.readUInt32BE(at), name = b.toString('latin1', at + 4, at + 8), body = b.subarray(at + 8, at + 8 + size); at += size + 12;
    if (name === 'IHDR') { width = body.readUInt32BE(0); height = body.readUInt32BE(4); depth = body[8]!; kind = body[9]!; if (body[12]) return null; }
    else if (name === 'PLTE') palette = body;
    else if (name === 'tRNS') clear = body;
    else if (name === 'acTL') return null;
    else if (name === 'IDAT') parts.push(body);
    else if (name === 'IEND') break;
  }
  const channels = ({ 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 } as Record<number, number>)[kind]; if (!channels || !width || !height) return null;
  let raw: Buffer; try { raw = inflateSync(Buffer.concat(parts)); } catch { return null; }
  const line = Math.ceil(width * channels * depth / 8), step = Math.max(1, channels * depth / 8); if (raw.length < (line + 1) * height) return null;
  const rows = new Uint8Array(line * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (line + 1)]!, from = y * (line + 1) + 1, to = y * line, up = to - line;
    for (let x = 0; x < line; x++) {
      const a = x >= step ? rows[to + x - step]! : 0, over = y ? rows[up + x]! : 0, c = x >= step && y ? rows[up + x - step]! : 0; let add = 0;
      if (filter === 1) add = a; else if (filter === 2) add = over; else if (filter === 3) add = (a + over) >> 1;
      else if (filter === 4) { const p = a + over - c, pa = Math.abs(p - a), pb = Math.abs(p - over), pc = Math.abs(p - c); add = pa <= pb && pa <= pc ? a : pb <= pc ? over : c; }
      rows[to + x] = raw[from + x]! + add;
    }
  }
  const data = new Uint8Array(width * height * 4), most = (1 << Math.min(depth, 8)) - 1;
  const value = (y: number, n: number): number => { // the n-th number of a line, in its own depth, or the upper half of 16 bits
    if (depth === 8) return rows[y * line + n]!; if (depth === 16) return rows[y * line + n * 2]!;
    const bit = n * depth; return (rows[y * line + (bit >> 3)]! >> (8 - depth - (bit & 7))) & most;
  };
  const key = clear && kind !== 3 ? Array.from({ length: channels }, (_, n) => (depth === 16 ? clear![n * 2]! : clear!.readUInt16BE(n * 2))) : null;
  for (let y = 0, o = 0; y < height; y++) for (let x = 0; x < width; x++, o += 4) {
    const v = value(y, x * channels);
    if (kind === 3) { data[o] = palette?.[v * 3] ?? 0; data[o + 1] = palette?.[v * 3 + 1] ?? 0; data[o + 2] = palette?.[v * 3 + 2] ?? 0; data[o + 3] = clear?.[v] ?? 255; continue; }
    if (channels < 3) {
      const g = depth < 8 ? Math.round(v * 255 / most) : v; data[o] = data[o + 1] = data[o + 2] = g;
      data[o + 3] = channels === 2 ? value(y, x * 2 + 1) : key && v === key[0] ? 0 : 255; continue;
    }
    const g = value(y, x * channels + 1), l = value(y, x * channels + 2); data[o] = v; data[o + 1] = g; data[o + 2] = l;
    data[o + 3] = channels === 4 ? value(y, x * 4 + 3) : key && v === key[0] && g === key[1] && l === key[2] ? 0 : 255;
  }
  return { width, height, data };
}

/** Whether a person could tell the two apart.
 *  Chrome draws a few edge pixels differently each time: in 276 pairs of the same page at most 58 of 255, and 40 pixels in a million. */
export function lookTheSame(a: Pixels, b: Pixels): boolean {
  if (a.width !== b.width || a.height !== b.height) return false;
  let far = 0, most = 0;
  for (let n = 0; n < a.data.length; n += 4) {
    const p = a.data[n + 3]!, q = b.data[n + 3]!; let d = Math.abs(p - q);
    for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(Math.round(a.data[n + c]! * p / 255) - Math.round(b.data[n + c]! * q / 255)));
    if (d > 16) far++; if (d > most) most = d;
  }
  return far <= 20 || (most <= 64 && far <= a.width * a.height / 10000);
}
