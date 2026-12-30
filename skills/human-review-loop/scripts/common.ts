// Small helpers that every script uses.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

/** Ends the program with a message for the person or agent who started it. */
export class Stop extends Error {}

export const sha = (x: string | Uint8Array, n = 10): string => createHash('sha1').update(x).digest('hex').slice(0, n);

/** JSON with sorted keys, so that the same thing always has the same fingerprint. */
export function sorted(x: unknown): string {
  return JSON.stringify(x, (_, v) => (v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : v));
}

export const readText = (path: string): string => readFileSync(path, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');

export function writeSafely(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path + '.new', text);
  renameSync(path + '.new', path);
}

export function load<T>(path: string, empty: T): T {
  if (!existsSync(path)) return empty;
  try { return JSON.parse(readText(path)); } catch (e) {
    throw new Stop(`WRONG: ${path}: ${(e as Error).message}. It holds what the person said, so repair it and do not delete it`);
  }
}
export const save = (path: string, x: unknown): void => writeSafely(path, JSON.stringify(x, null, 1) + '\n');

export function readContent(path: string): any {
  try { return JSON.parse(readText(path)); } catch (e) { throw new Stop(`${path}: ${(e as Error).message}`); }
}

const MONTHS = 'January February March April May June July August September October November December'.split(' ');
const two = (n: number) => String(n).padStart(2, '0');
export const today = (d = new Date()): string => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
/** "2026-05-01" becomes "1 May" */
export const day = (iso: string): string => { const [, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m! - 1]}`; };
export const moment = (d = new Date()): string => `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${two(d.getHours())}:${two(d.getMinutes())}`;

export const escape = (t: string): string => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');

/** Runs the main function of a script when it was started directly, and turns a Stop into a plain message. */
export function start(main: () => void | Promise<void>): void {
  Promise.resolve().then(main).catch((e) => { console.error(e instanceof Stop ? e.message : e); process.exitCode = 1; });
}
