#!/usr/bin/env node
// Compares the project with its review page, and says what a person can't find there.
//   node missing.ts review/content.json              what is on the page, and what is not
//   node missing.ts review/content.json <folder>     when the project is not the folder around "review"
// Each thing it names belongs on the page, or in "leftOut" with a reason, which the page shows to the person. The builder prints the short form.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { readContent, readText, start, Stop } from './common.ts';
import { flowsIn } from './mermaid.ts';
import { inUse, isNew, look } from './setup.ts';

type Seen = { words: Set<string>; flow: boolean; colors: boolean; sounds: boolean; films: boolean; files: boolean };
/** What a person needs to know a project. "is" finds it by the names of parts and sections, and "holds" on a part says it outright. */
export const SUBJECTS: Record<string, { say: string; is: RegExp; or?: (s: Seen) => boolean }> = {
  guide: { say: 'what it is, and how each part of it works', is: /\b(guide|overview|how it works|about)\b/ },
  flow: { say: 'a map of the way a person takes through it, with a picture on each step ("flow": true)', is: /^$/, or: (s) => s.flow },
  screens: { say: 'every screen or page, and its states', is: /\b(screens?|pages?|states?|ui)\b/ },
  look: { say: 'the colors with their names, the type, buttons and their states ("colors")', is: /^$/, or: (s) => s.colors },
  pictures: { say: 'every picture, and where it is used', is: /\b(assets?|art|pictures?|images?|photos?|drawings?|illustrations?)\b/ },
  icons: { say: 'every icon, and the logo', is: /\b(icons?|logos?)\b/ },
  words: { say: 'every text a person reads, in each language', is: /\b(words?|texts?|copy|translations?|languages?)\b/ },
  sound: { say: 'every sound, to play', is: /\b(sounds?|music|voices?)\b/, or: (s) => s.sounds },
  films: { say: 'every film, to play', is: /\b(films?|videos?)\b/, or: (s) => s.films },
  numbers: { say: 'rules, prices, rewards', is: /\b(numbers?|rules?|prices?|balance)\b/ },
  plans: { say: 'where it stands, what is next, what is missing', is: /\bplans?\b|roadmap|where we are/ },
  decisions: { say: 'what was decided, when and why', is: /decisions?\b|decided/ },
  documents: { say: 'design, research, how it is built', is: /\b(documents?|docs?)\b/, or: (s) => s.files },
};
export type LeftOut = { what: string; why: string; files?: string | string[]; part?: string | string[]; all?: boolean };
type Gap = { subject: string; more: string[]; count: number };

const isDir = (d: string) => existsSync(d) && statSync(d).isDirectory(), list = (x?: string | string[]) => [x ?? []].flat();
/** The folder around "review", or the nearest one with a .git. */
export function projectOf(base: string): string | null {
  const bits = resolve(base).split(sep), at = bits.lastIndexOf('review'); if (at > 1) return bits.slice(0, at).join(sep);
  for (let d = resolve(base); d !== dirname(d); d = dirname(d)) if (existsSync(join(d, '.git'))) return d; return null;
}
const letters = (t: string) => t.replace(/\]\([^)]*\)/g, ']').replace(/<[^<>]{1,300}>|&\w+;|&#\w+;/g, ' ').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const stem = (f: string) => basename(f).replace(/\.\w+$/, '').replace(/@\dx$/, '').toLowerCase();

export function missing(content: any, base: string, root: string): { there: string[]; gaps: Gap[] } {
  const parts: any[] = content.parts || [], sections: any[] = parts.flatMap((p) => [p, ...(p.sections || [])]), items: any[] = sections.flatMap((s) => s.items || []), f = look(root), left: LeftOut[] = content.leftOut || [];
  if (left.some((l) => l.all) || isNew(f)) return { there: [], gaps: [] }; // one thing only, or an idea that has nothing to show yet
  const files = sections.filter((s) => !s.flow).map((s) => s.file).filter(Boolean), seen: Seen = { words: new Set(sections.flatMap((s) => [s.id, s.name]).filter(Boolean).map((x) => String(x).toLowerCase())), flow: sections.some((s) => s.flow), colors: items.some((i) => i.colors?.length), sounds: items.some((i) => i.sounds?.length), films: items.some((i) => i.videos?.length), files: files.length > 0 };
  const out = new Set(left.flatMap((l) => list(l.part))), away = left.flatMap((l) => list(l.files)).map((x) => x.replace(/^\.\/|\/+$/g, '')), isAway = (x: string) => away.some((a) => x === a || x.startsWith(a + '/')), holds = new Set(parts.flatMap((p) => list(p.holds)));
  const game = f.kinds.some((k) => ['Godot', 'Unity', 'Bevy', 'Phaser'].includes(k)), pictures = inUse(f.pictures), sounds = inUse(f.sounds), films = inUse(new Map(f.films.map((x) => [dirname(x), f.films.filter((y) => dirname(y) === dirname(x))]))), product = !!(f.screens.length || f.kinds.length || pictures.length);
  const asked: Record<string, boolean> = { flow: product, screens: product, look: product, icons: product, words: product, pictures: !!pictures.length, sound: !!sounds.length, films: !!films.length, numbers: game, documents: !!f.docs.length }, has = (k: string) => holds.has(k) || !!SUBJECTS[k]!.or?.(seen) || [...seen.words].some((w) => SUBJECTS[k]!.is.test(w));

  // which files are there: by their path, or by their name when the page has a smaller copy
  const used: string[] = []; const collect = (x: any): void => { if (Array.isArray(x)) x.forEach(collect); else if (x && typeof x === 'object') { if (typeof x.src === 'string') used.push(x.src); Object.values(x).forEach(collect); } }; collect(parts); for (const i of items) for (const k of ['pics', 'sounds', 'videos']) for (const x of i[k] || []) if (typeof x === 'string') used.push(x);
  const paths = new Set([...used, ...files].map((x) => relative(root, resolve(base, x)).split(sep).join('/'))), stems = new Set(used.map(stem)), lacks = (l: [string, string[]][]) => l.map(([d, all]): [string, number, number] => [d, all.filter((x) => !isAway(x) && !paths.has(x) && !stems.has(stem(x))).length, all.length]).filter(([, n]) => n).sort((a, b) => b[1] - a[1]);
  // a document may have been put on the page by a script: then most of its sentences are there
  const text = letters(JSON.stringify(parts).replace(/\\[nt"]/g, ' ')) + files.map((x) => { const at = resolve(base, x); return existsSync(at) ? letters(readText(at)) : ''; }).join('');
  const shown = (file: string) => { if (paths.has(file)) return true; const all = readText(join(root, file)).split('\n').map(letters), long = all.filter((x) => x.length > 30), l = long.length ? long : all.filter((x) => x.length > 8), some = l.filter((_, n) => n % Math.ceil(l.length / 16) === 0).map((x) => x.slice(0, 60)); return some.length > 0 && some.filter((x) => text.includes(x)).length >= some.length / 2; };

  const more: Record<string, string[]> = {
    documents: f.docs.filter((d) => !isAway(d.file) && !shown(d.file)).map((d) => `${d.file}  "${d.title}"`),
    pictures: lacks(pictures).map(([d, n, all]) => `${d}: ${n} of ${all}`), sound: lacks(sounds).map(([d, n, all]) => `${d}: ${n} of ${all}`), films: lacks(films).map(([d, n, all]) => `${d}: ${n} of ${all}`) };
  // each flow that the project has drawn, each step with its screen, each text under the screen where it stands
  const maps = sections.filter((s) => s.flow), drawn = new Set(maps.filter((s) => s.file).map((s) => relative(root, resolve(base, s.file)).split(sep).join('/'))), charted = flowsIn(root, f.docs.filter((d) => !isAway(d.file))), own = maps.filter((s) => !s.file), steps = own.flatMap((s) => (s.items || []).filter((i: any) => i.kind !== 'choice')), bare = steps.filter((i: any) => !i.pics?.length), waiting = charted.filter((d) => !drawn.has(d.file));
  const undrawn = waiting.reduce((n, d) => n + d.charts.length, 0) > own.length ? waiting : [], tables = sections.filter((s) => s.cols && (s.items || []).length > 20 && (SUBJECTS.words!.is.test(`${s.id} ${s.name}`.toLowerCase()) || parts.some((p) => p.sections?.includes(s) && (SUBJECTS.words!.is.test(`${p.id} ${p.name}`.toLowerCase()) || list(p.holds).includes('words'))))), alone = tables.filter((s) => !s.seen && !s.items.some((i: any) => i.pics?.length));
  more.flow = [...undrawn.flatMap((d) => [`${d.file} draws ${d.charts.length}. A part with "flow": true and "file": "${relative(base, join(root, d.file)).split(sep).join('/')}" shows them all`, ...d.charts.map((c) => `  ${c.name}`)]), ...(bare.length > steps.length / 3 ? [`${bare.length} of ${steps.length} steps have no picture`] : [])];
  more.words = alone.length ? [`${alone.map((s) => s.name || s.id).join(', ')}: no picture of the screen where the texts stand. "seen": "shots/words.json" puts each under its screen`] : [];
  const count: Record<string, number> = { flow: more.flow.length ? Math.max(1, undrawn.reduce((n, d) => n + d.charts.length, 0)) : 0, words: more.words.length, documents: more.documents!.length, pictures: lacks(pictures).reduce((a, [, n]) => a + n, 0), sound: lacks(sounds).reduce((a, [, n]) => a + n, 0), films: lacks(films).reduce((a, [, n]) => a + n, 0) }, there: string[] = [], gaps: Gap[] = [];
  for (const k of Object.keys(SUBJECTS)) {
    if (out.has(k) || asked[k] === false) { if (has(k)) there.push(k); continue; }
    if (has(k) && !count[k]) there.push(k); else gaps.push({ subject: k, more: more[k] || [], count: has(k) ? count[k]! : 0 });
  }
  return { there, gaps };
}

/** One line for the builder. */
export function inShort(content: any, base: string): string {
  const root = projectOf(base); if (!root || !isDir(root)) return '';
  const { gaps } = missing(content, base, root); return gaps.length ? `a person can't find everything about the project here: ${gaps.map((g) => (g.count && g.subject === 'flow' ? 'flows' : g.count && g.subject === 'words' ? 'the screen of each text' : g.count ? `${g.count} ${(g.subject === 'sound' ? 'sounds' : g.subject).slice(0, g.count === 1 ? -1 : undefined)}` : `no ${g.subject}`)).join(', ')}. More: node ${relative(process.cwd(), import.meta.filename).startsWith('..') ? import.meta.filename : relative(process.cwd(), import.meta.filename)} <content.json>` : '';
}

if (import.meta.main) start(() => {
  const { values: v, positionals: [file, folder] } = parseArgs({ allowPositionals: true, options: { help: { type: 'boolean', short: 'h' } } });
  if (v.help || !file) { console.log(readFileSync(import.meta.filename, 'utf8').split('\n').slice(1, 5).map((l) => l.slice(3)).join('\n')); if (!v.help) process.exitCode = 2; return; }
  const base = dirname(resolve(file)), root = folder ? resolve(folder) : projectOf(base); if (!root) throw new Stop('Which folder is the project? Add it at the end');
  const { there, gaps } = missing(readContent(resolve(file)), base, root); if (there.length) console.log(`On the page: ${there.join(', ')}`);
  if (!gaps.length) { console.log('Nothing is missing without a reason'); return; }
  console.log('Not on the page:');
  for (const g of gaps) { console.log(`  ${g.subject}: ${g.count && ['flow', 'words'].includes(g.subject) ? 'not all of it' : g.count ? `${g.count} ${g.count === 1 ? 'is' : 'are'} not there` : SUBJECTS[g.subject]!.say}`); for (const m of g.more.slice(0, 40)) console.log('    ' + m); if (g.more.length > 40) console.log(`    and ${g.more.length - 40} more`); }
  console.log('Put each on the page, or write in "leftOut" why it is not there. If it is there under another name, say so with "holds" on its part');
});
