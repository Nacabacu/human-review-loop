// What the tests share: a folder of their own, the scripts, and counting what failed.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const SCRIPTS = join(import.meta.dirname, '../skills/human-review-loop/scripts');
export const script = (name: string): string => join(SCRIPTS, name);
export const run = (name: string, ...args: string[]): string => execFileSync('node', [script(name), ...args], { encoding: 'utf8' });

let bad = 0;
export const ok = (what: string, good: unknown, more: unknown = ''): void => { if (!good) bad++; console.log(good ? 'ok  ' : 'FAIL', what, good ? '' : more); };
/** Runs a test in an empty folder, and ends the program with an error when something failed. */
export async function test(work: (folder: string) => Promise<void>, end: () => unknown = () => {}): Promise<never> {
  const d = mkdtempSync(join(tmpdir(), 'hr-'));
  try { await work(d); } catch (e) { ok('it runs to the end', false, (e as Error).stack); } finally { await end(); rmSync(d, { recursive: true, force: true }); }
  process.exit(bad ? 1 : 0);
}
/** Types into a field the way the page expects it. */
export const type = (field: string, text: string): string => `(() => { const x = ${field}; x.value = ${JSON.stringify(text)}; x.dispatchEvent(new Event('input', { bubbles: true })); review.flush(); })()`;
