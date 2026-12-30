// A small project in a folder of its own, for the tests of the scripts.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';
import { script } from './lib.ts';

export type Color = [number, number, number];
export type Project = { d: string; write: (content: object) => void; file: (name: string, body: string | Uint8Array) => void; run: (name: string, ...args: string[]) => Promise<{ code: number; out: string }>; pipe: (text: string) => Promise<{ code: number; out: string }> };

const start = (args: string[], text = '') => new Promise<{ code: number; out: string }>((yes) => {
  const p = spawn('node', args); let out = ''; for (const s of [p.stdout, p.stderr]) s.on('data', (x) => (out += x)); p.on('close', (code) => yes({ code: code ?? -1, out })); p.stdin.end(text);
});
export const project = (work: (p: Project) => Promise<void>) => async (): Promise<void> => {
  const d = mkdtempSync(join(tmpdir(), 'hr-')), content = join(d, 'content.json');
  const run = async (name: string, args: string[], text?: string) => { const r = await start([script(name), content, ...args], text); if (/\n\s+at .*:\d+:\d+/.test(r.out)) throw new Error('it crashed: ' + r.out); return r; };
  try {
    await work({ d, write: (c) => writeFileSync(content, JSON.stringify(c)), file: (name, body) => writeFileSync(join(d, name), body), run: (name, ...args) => run(name, args), pipe: (text) => run('answer.ts', ['-'], text) });
  } finally { rmSync(d, { recursive: true, force: true }); }
};

/** A picture in one color. "paint" may change single pixels, "note" is text inside the file that nobody sees. */
export function png(color: Color, { w = 40, h = 40, paint = (): Color | undefined => undefined, note = '' }: { w?: number; h?: number; paint?: (x: number, y: number) => Color | undefined; note?: string } = {}): Buffer {
  const part = (name: string, body: Buffer) => { const b = Buffer.concat([Buffer.from(name), body]), size = Buffer.alloc(4), sum = Buffer.alloc(4); size.writeUInt32BE(body.length); sum.writeUInt32BE(crc32(b)); return Buffer.concat([size, b, sum]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, 2, 0, 0, 0], 8);
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw.set(paint(x, y) || color, y * (w * 3 + 1) + 1 + x * 3);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), part('IHDR', head), ...(note ? [part('tEXt', Buffer.from('note\0' + note))] : []), part('IDAT', deflateSync(raw)), part('IEND', Buffer.alloc(0))]);
}
