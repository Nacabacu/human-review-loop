// The pictures, sounds and films that go into the page. Chrome makes the pictures small; without it they go in as they are.
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { chrome, findChrome, type Browser } from './chrome.ts';
import { sha, writeSafely } from './common.ts';
import { isPng, lookTheSame, readPng } from './png.ts';

const KINDS: Record<string, string> = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.bmp': 'image/bmp',
  '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.mov': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.flac': 'audio/flac',
};
type Info = { w?: number; h?: number; clear?: number };
type Job = { file: string; raw: Buffer; pixel: boolean; side: number };

/** An m4a or mp4 carries the time it was made. Only its sound and picture count, not the wrapping. */
function core(b: Buffer): Uint8Array {
  if (b.toString('latin1', 4, 8) !== 'ftyp') return b;
  const found: Buffer[] = [];
  for (let at = 0; at + 8 <= b.length;) {
    let size = b.readUInt32BE(at), head = 8;
    if (size === 1) { if (at + 16 > b.length) return b; size = Number(b.readBigUInt64BE(at + 8)); head = 16; }
    if (size === 0) size = b.length - at; if (size < head) return b;
    if (b.toString('latin1', at + 4, at + 8) === 'mdat') found.push(b.subarray(at + head, at + size));
    at += size;
  }
  return found.length ? Buffer.concat(found) : b;
}

const moves = (b: Buffer, kind: string) => kind === 'image/gif' || (kind === 'image/png' && b.subarray(0, 4096).includes('acTL')) || (kind === 'image/webp' && b.subarray(0, 64).includes('ANIM'));

// Runs in the page: draws a picture at its new size and gives it back as WebP
const SHRINK = `async (address, side, quality, pixel) => {
  const blob = await (await fetch(address)).blob(); let i = await createImageBitmap(blob); const W = i.width, H = i.height;
  const scale = pixel ? 1 : H > W * 2.4 ? Math.min(1, side / W, 12000 / H) : Math.min(1, side / Math.max(W, H)), w = Math.max(1, Math.round(W * scale)), h = Math.max(1, Math.round(H * scale));
  if (scale < 1) i = await createImageBitmap(blob, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' });
  const c = new OffscreenCanvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0);
  const d = x.getImageData(0, 0, w, h).data; let clear = 0; for (let n = 3; n < d.length; n += 4) if (d[n] < 250) { clear = 1; break; }
  const out = await c.convertToBlob({ type: 'image/webp', quality: pixel ? 1 : quality / 100 }), r = new FileReader(); await new Promise((y) => { r.onload = y; r.readAsDataURL(out); });
  return { w, h, clear, scaled: scale < 1, data: r.result };
}`;
// Runs in the page: the pixels of a file that png.ts can't read
const PIXELS = `async (address) => { const i = await createImageBitmap(await (await fetch(address)).blob()), c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0);
  const u = new Uint8Array(await new Blob([c.getImageData(0, 0, i.width, i.height).data]).arrayBuffer()); let t = ''; for (let n = 0; n < u.length; n += 32768) t += String.fromCharCode(...u.subarray(n, n + 32768)); return [i.width, i.height, btoa(t)]; }`;

export class Media {
  jobs = new Map<string, Job>();
  info = new Map<string, Info>();
  out: Record<string, string> = {};
  errors: string[];
  full = ''; // why pictures went in at full size
  #shas = new Map<string, string>();
  #same = new Map<string, boolean>();
  #browser: Promise<Browser> | undefined;
  #base: string; #side: number; #quality: number;
  #cache = join(tmpdir(), 'human-review-cache');

  constructor(base: string, side: number, quality: number, errors: string[]) {
    this.#base = base; this.#side = side; this.#quality = quality; this.errors = errors; mkdirSync(this.#cache, { recursive: true });
  }

  add(src: string, where: string, pixel = false, side = 0): string | null {
    const file = resolve(this.#base, src);
    if (!existsSync(file) || !statSync(file).isFile()) { this.errors.push(`${where}: there is no file ${src}`); return null; }
    const raw = readFileSync(file); side ||= this.#side;
    const key = sha(raw) + (pixel ? 'p' : '') + (side !== this.#side ? '-' + side : '');
    this.jobs.set(key, { file, raw, pixel, side }); return key;
  }
  sha(key: string): string {
    let s = this.#shas.get(key); if (!s) this.#shas.set(key, s = sha(core(this.jobs.get(key)!.raw))); return s;
  }
  suffix = (key: string): string => extname(this.jobs.get(key)!.file);
  kind = (file: string): string => KINDS[extname(file).toLowerCase()] || 'application/octet-stream';
  #open(): Promise<Browser> { return (this.#browser ??= chrome().then(async (b) => { await b.go('data:text/html,'); return b; })); }
  async close(): Promise<void> { if (this.#browser) await this.#browser.then((b) => b.close(), () => {}); this.#browser = undefined; }

  /** The same bytes, or pixels that nobody can tell apart. */
  same(old: { sha: string; file: string }, now: { sha: string; key: string }): boolean {
    if (old.sha === now.sha) return true;
    const id = old.sha + ' ' + now.sha; let s = this.#same.get(id); if (s !== undefined) return s;
    const file = join(this.#base, old.file), raw = this.jobs.get(now.key)!.raw; s = false;
    if (existsSync(file) && isPng(raw)) { const b = readFileSync(file), x = readPng(b), y = x && readPng(raw); s = !!(x && y && lookTheSame(x, y)); }
    this.#same.set(id, s); return s;
  }
  /** The rest of this program compares without waiting. So pictures that only a browser can read are compared here first. */
  async compareFirst(pairs: [{ sha: string; file: string }, string][]): Promise<void> {
    for (const [old, key] of pairs) {
      const id = old.sha + ' ' + this.sha(key), file = join(this.#base, old.file), job = this.jobs.get(key)!, still = (b: Buffer, f: string) => /^image\/(?!svg)/.test(this.kind(f)) && !moves(b, this.kind(f));
      if (old.sha === this.sha(key) || this.#same.has(id) || !existsSync(file)) continue;
      const raw = readFileSync(file); if ((isPng(raw) && readPng(raw) && isPng(job.raw) && readPng(job.raw)) || !still(raw, file) || !still(job.raw, job.file) || !findChrome()) continue;
      try {
        const b = await this.#open(), [x, y] = await Promise.all([[raw, file], [job.raw, job.file]].map(async ([r, f]) => {
          const [width, height, data] = await b.js<[number, number, string]>(`(${PIXELS})(${JSON.stringify(`data:${this.kind(f as string)};base64,${(r as Buffer).toString('base64')}`)})`);
          return { width, height, data: new Uint8Array(Buffer.from(data, 'base64')) };
        }));
        this.#same.set(id, lookTheSame(x!, y!));
      } catch { /* a file that is no picture: its bytes decide */ }
    }
  }

  async #pack(key: string): Promise<void> {
    const { file, raw, pixel, side } = this.jobs.get(key)!; let kind = this.kind(file), bytes = raw, info: Info = {};
    if (kind === 'image/png') info = { w: raw.readUInt32BE(16), h: raw.readUInt32BE(20) };
    const small = kind === 'image/png' && raw.length < 3000 ? readPng(raw) : null; // nothing to win, so no browser is needed
    if (small && Math.max(small.width, small.height) <= side) { if (small.data.some((v, n) => n % 4 === 3 && v < 250)) info.clear = 1; }
    else if (/^image\/(?!svg|x-icon)/.test(kind) && !moves(raw, kind)) {
      const keep = join(this.#cache, `${key}-c1-${pixel ? 'pixel' : side}-${this.#quality}`);
      if (!existsSync(keep + '.json') && findChrome()) {
        try {
          const b = await this.#open(), r = await b.js(`(${SHRINK})(${JSON.stringify(`data:${kind};base64,${raw.toString('base64')}`)}, ${Math.max(side, 1)}, ${this.#quality}, ${pixel})`), small = Buffer.from(r.data.split(',')[1], 'base64');
          const use = small.length < raw.length || r.scaled; writeSafely(keep, (use ? small : raw).toString('base64'));
          writeSafely(keep + '.json', JSON.stringify({ kind: use ? 'image/webp' : kind, info: { w: r.w, h: r.h, ...(r.clear ? { clear: 1 } : {}) } }));
        } catch (e) { this.full = (e as Error).message.split('\n')[0]!; }
      }
      if (existsSync(keep + '.json')) { bytes = Buffer.from(readFileSync(keep, 'utf8'), 'base64'); ({ kind, info } = JSON.parse(readFileSync(keep + '.json', 'utf8'))); } else this.full ||= 'no Chrome, Chromium or Edge was found';
    }
    this.info.set(key, info); this.out[key] = `data:${kind};base64,${bytes.toString('base64')}`;
  }
  async run(): Promise<void> {
    const keys = [...this.jobs.keys()]; let next = 0;
    await Promise.all(Array.from({ length: 4 }, async () => { while (next < keys.length) await this.#pack(keys[next++]!); }));
    this.out = Object.fromEntries(keys.map((k) => [k, this.out[k]!]));
  }
}
