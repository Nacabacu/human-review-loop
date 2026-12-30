// Makes the small pictures and sounds of the example game. node make.ts
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = (f: string) => join(import.meta.dirname, 'art', f); mkdirSync(out(''), { recursive: true });
const EYES = '<circle cx="82" cy="78" r="17" fill="#fff"/><circle cx="118" cy="78" r="17" fill="#fff"/><circle cx="85" cy="80" r="8" fill="#1b2430"/><circle cx="115" cy="80" r="8" fill="#1b2430"/>';
const ANIMALS: Record<string, { a: string; b: string; extra: (a: string) => string }> = {
  frog: { a: '#5c9e52', b: '#dff0b8', extra: (a) => `<path d="M40 150q-18 28 12 30l22-22zM160 150q18 28-12 30l-22-22z" fill="${a}"/><circle cx="78" cy="66" r="24" fill="${a}"/><circle cx="122" cy="66" r="24" fill="${a}"/>` },
  newt: { a: '#d2773c', b: '#ffe3b0', extra: (a) => `<path d="M150 130q50 10 34-44-2 34-40 22z" fill="${a}"/><path d="M100 40l10 18H90zM74 48l12 14-18 4zM126 48l6 18-18-4z" fill="${a}"/>` },
  heron: { a: '#6d86a8', b: '#eef3fa', extra: () => '<path d="M100 96l70 14-70 10z" fill="#e0a530"/><path d="M84 160v28M116 160v28" stroke="#e0a530" stroke-width="7"/>' },
  beetle: { a: '#6a4c93', b: '#e6d6f5', extra: (a) => `<path d="M80 52Q70 26 54 26M120 52q10-26 26-26" stroke="${a}" stroke-width="7" fill="none"/><path d="M46 100L26 90M44 122l-22 4M154 100l20-10M156 122l22 4" stroke="${a}" stroke-width="7"/>` } };
const svg = (back: string, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="400" height="400"><rect width="200" height="200" fill="${back}"/>${body}</svg>`;
for (const [k, { a, b, extra }] of Object.entries(ANIMALS)) {
  writeFileSync(out(k + '-new.svg'), svg(b, `<ellipse cx="100" cy="186" rx="60" ry="8" fill="#0002"/>${extra(a)}<ellipse cx="100" cy="112" rx="60" ry="56" fill="${a}"/><ellipse cx="100" cy="130" rx="36" ry="32" fill="${b}"/>${EYES}<path d="M86 104q14 12 28 0" stroke="#1b2430" stroke-width="4" fill="none" stroke-linecap="round"/>`));
  if (k !== 'beetle') writeFileSync(out(k + '-old.svg'), svg('#e8e8e8', `<circle cx="100" cy="108" r="58" fill="${a}"/>${EYES}`));
}
function tone(name: string, notes: number[], step = .12) {
  const each = Math.trunc(22050 * step), b = Buffer.alloc(44 + notes.length * each * 2);
  b.write('RIFF', 0); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(22050, 24); b.writeUInt32LE(44100, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(b.length - 44, 40);
  notes.forEach((f, n) => { for (let t = 0; t < each; t++) b.writeInt16LE(Math.trunc(9000 * Math.sin(2 * Math.PI * f * t / 22050) * (1 - t / (22050 * step))), 44 + (n * each + t) * 2); });
  writeFileSync(out(name), b);
}
tone('hop.wav', [420, 640]); tone('splash.wav', [300, 180, 120]); tone('win.wav', [523, 659, 784, 1047]); tone('pond-song.wav', [392, 440, 523, 440, 392, 330, 392, 294], .28);
