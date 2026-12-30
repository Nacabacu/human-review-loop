#!/usr/bin/env node
// Keeps what the person said, and what was done about it. Run it with the pasted text BEFORE you change anything:
//   node answer.ts review/content.json answer.txt      saves the text as the next round (or from standard input: "-")
// Then, while you work, for each thing the person asked for:
//   node answer.ts review/content.json --did C-frog "Its eyes are further apart"
//   node answer.ts review/content.json --not-done L2 "The engine can't do this. The nearest thing would be ..."
//   node answer.ts review/content.json --see D1 L3                   the result of D1 can be seen at L3
//   node answer.ts review/content.json --look C-frog                 you had to guess, so the person should look at it once more
//   node answer.ts review/content.json --also L1 "Same frog here"    why a thing changed that nobody asked for
//   node answer.ts review/content.json --unchecked "Sound on a phone"
// All of these can be given more than once in one call. Without any of them it says what is still open.
// There is no command that closes a thing. What was done exactly as asked is listed on the next page, and closes with the next text if the person says nothing
// against it. What only they can judge, such as a new picture, comes back and waits for their "Looks good".
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { load, readContent, readText, save, start, Stop, today, sayUnread } from './common.ts';
import { Content, ID } from './content.ts';
import { DONE, itemsOf, JOINED, keep, mark, openAsks, readRounds } from './rounds.ts';
import type { Approved, Ask, Round } from './types.ts';

const HEAD = /^(Decided:|Please change:|Written before the last change, so maybe done already:|Anything else:|About things that are no longer on the page:|Looks good, .*\(\d+ of \d+\): .*|Not answered yet, so not a yes: .*)\s*$/;
const LINES: [string, RegExp][] = [['Decided', new RegExp(`^- (${ID}) → ([A-Z]: .*)$`, 'u')], ['Please change', new RegExp(`^\\d+\\. \\[(${ID})\\] (.*)$`, 'u')],
  ['Written before the last change', new RegExp(`^- \\[(${ID})\\] (.*)$`, 'u')], ['About things that are no longer on the page', new RegExp(`^- \\[(${ID})\\] → (.*)$`, 'u')]];
type Said = Ask & { line?: string };

/** The copied text as data. Lines that fit nowhere are returned too, so that nothing the person wrote is lost. */
export function parse(text: string): { code: string; page: string; asks: Said[]; good: string[]; lost: string[] } {
  const r = { code: '', page: '', asks: [] as Said[], good: [] as string[], lost: [] as string[] }; let kind = '', cur: Said | null = null;
  for (const line of text.replace(/\r/g, '').split('\n')) {
    const x = line.trim(), h = line.match(HEAD), page = x.match(/^\((?:round \d+, )?page (?:([0-9a-f]{6}) )?of (.*)\)$/);
    if (page && !kind) { r.code = page[1] || ''; r.page = page[2]!; continue; }
    if (/: my review$/.test(x) && !kind) continue;
    if (h) {
      kind = x.split(',')[0]!.split(':')[0]!; cur = null;
      if (kind === 'Looks good') r.good.push(...h[1]!.slice(h[1]!.lastIndexOf('): ') + 3).split(/\s+/).filter(Boolean));
      if (kind === 'Anything else') r.asks.push(cur = { id: 'any', name: 'About the whole project', said: [] });
      continue;
    }
    const m = line.match(LINES.find(([k]) => k === kind)?.[1] || /(?!)/);
    if (m) {
      const [, id, rest] = m as unknown as [string, string, string]; r.asks.push(cur = { id, name: '', said: [] });
      if (kind === 'Decided') { const q = rest.match(/^(.*) \((.*)\)$/); Object.assign(cur, { name: q ? q[2] : id, decided: rest[0], line: rest, said: [q ? q[1] : rest] }); }
      else if (kind.startsWith('About')) Object.assign(cur, { name: id, said: [rest] });
      else cur.name = rest.replace(' (good apart from this)', '').replace(/ \(still not right, asked in round \d+\)$/, '');
      if (kind.startsWith('Written')) cur.late = true;
    } else if (cur && (x || cur.said.length)) {
      const y = x.replace(/^(→|My comment:)\s*/, ''), said = cur.said;
      if (y !== x || !said.length || x.startsWith('About: ') || said.at(-1)!.startsWith('About: ')) said.push(y); else said[said.length - 1] += '\n' + y;
    } else if (x) r.lost.push(x);
  }
  for (const a of r.asks) a.said = a.said.map((w) => w.trim()).filter(Boolean);
  return r;
}

/** Saves a text as the next round, before anything is changed. */
export async function take(file: string, text: string): Promise<void> {
  const base = dirname(resolve(file)), c = new Content(readContent(file), base), media = c.media;
  if (c.errors.length) throw new Stop(c.errors.map((e) => 'WRONG: ' + e).join('\n') + '\nNothing was saved. Repair the content first, then run this again');
  const here = new Map(itemsOf(c.parts).map((i) => [i.id, i])), r = parse(text), done = readRounds(base), flat = (t: string) => t.split(/\s+/).filter(Boolean).join(' ');
  if (!r.asks.length && !r.good.length) throw new Stop('This is not the text of a review page: it has no answers in it. Nothing was saved');
  const twin = done.find((d) => flat(d.text) === flat(text)); if (twin) { console.log(`This text is already saved as round ${twin.round}. Nothing was changed`); return status(base); }
  const n = (done.at(-1)?.round || 0) + 1, yes = load<Record<string, Approved>>(join(base, 'approved.json'), {}), asks = openAsks(done), date = today(), notes: string[] = [], fresh: Ask[] = [], good: string[] = [];
  const marks = load<Record<string, Record<string, string>>>(join(base, 'shown.json'), {})[r.code];
  if (!r.code) notes.push('the text does not name its page, so what is approved is taken from how things are now');
  else if (!marks) notes.push('the text comes from a page that is not remembered here, so nothing in it is saved as approved. Build again and ask the person to look once more');
  const close = (k: string, how: string) => { const a = asks.get(k); if (a) a[1].closed = { how, round: n, date }; };
  for (const { line = '', late, ...a } of r.asks as (Said & { late?: boolean })[]) {
    if (a.id === 'any') a.id = 'any-' + n;
    const k = a.id, i = here.get(k), was = asks.get(k), ask: Ask = a;
    if (late) {
      if (done.some((d) => d.asks.some((b) => b.id === k && JSON.stringify(b.said) === JSON.stringify(a.said)))) continue; // an old comment that was never cleared
      ask.late = true;
    }
    if (i && line.endsWith(`(${i.name})`)) { ask.name = i.name; ask.said[0] = line.slice(0, -i.name.length - 3); } // a name can have brackets of its own
    if (was) { ask.since = was[1].since ?? was[0].round; ask.name = was[1].name || ask.name; close(k, 'asked again'); }
    if (i?.why && ask.decided) { ask.why = i.why; if (i.advice) ask.advice = i.advice; } // the question leaves the page, and its reason would leave with it
    if (i) { ask.was = keep(i, media, base); ask.mark = mark(i, media); }
    if (yes[k]) { ask.approved = yes[k]; delete yes[k]; } // a comment is stronger than an old yes. The approved state stays here, in case it should come back
    fresh.push(ask);
  }
  for (const k of r.good) {
    if (fresh.some((a) => a.id === k)) continue; const i = here.get(k);
    if (i) {
      if (r.code && marks?.[k] !== mark(i, media)) { if (marks) notes.push(`${k} is not as it was on the page the person saw, so its yes is not saved. It stays open`); continue; }
      yes[k] = { ...keep(i, media, base), round: n, date };
    } else if (!asks.has(k)) {
      if (!yes[k]) { notes.push(`${k} is not on the page and nothing is known about it`); continue; }
      delete yes[k]; // the person agrees that it is gone
    }
    close(k, 'accepted'); good.push(k);
  }
  // the page showed these at another thing, so the answer to that thing is the answer to them
  for (const [k, [first, a]] of asks) {
    const at = (marks?.[JOINED + k] || '').split(' ').filter(Boolean); if (!at.length || a.closed) continue; const again = fresh.filter((f) => at.includes(f.id));
    for (const f of again) { f.same = [...new Set([...(f.same || []), ...(a.same || []), k])]; f.since = Math.min(f.since ?? n, a.since ?? first.round); }
    if (again.length || good.some((g) => at.includes(g))) close(k, again.length ? (again.every((f) => f.decided) ? 'answered' : 'asked again') : 'accepted');
  }
  // the page listed these as done, and the person had nothing against it
  for (const [k, [first]] of asks) {
    const seen = marks?.[DONE + k], i = here.get(k); if (!seen || asks.get(k)![1].closed) continue;
    if (fresh.some((a) => a.id === 'decided-' + k)) { close(k, 'asked again'); continue; }
    if (i && seen !== mark(i, media)) continue; // it has changed since that page, so it is looked at again when the next one is built
    if (i && !i.options) yes[k] = { ...keep(i, media, base), round: n, date, asked: first.round }; close(k, 'done as asked');
  }
  for (const x of r.lost) notes.push(`could not place this line, so read it yourself: "${x}"`);
  for (const d of done) save(join(base, `rounds/${d.round}.json`), d);
  save(join(base, `rounds/${n}.json`), { round: n, date, page: r.page, asks: fresh, good, also: {}, unchecked: '', text: text.trim() + '\n' } satisfies Round);
  save(join(base, 'approved.json'), yes);
  console.log(`Round ${n} is saved: ${fresh.length} asked for, ${good.length} approved. Pictures of before are kept, so you can start changing things`);
  for (const x of notes) console.log('look at:', x);
  status(base);
}

function status(base: string): void {
  const asks = openAsks(readRounds(base));
  for (const [k, [r, a]] of asks) console.log(`${a.did ? 'done' : 'TO DO'}: ${k} (round ${r.round}, ${a.name}): ${a.said.map((w) => w.replaceAll('\n', ' ')).join(' / ')}${a.did ? ` → ${a.done === false ? 'NOT DONE: ' : ''}${a.did}` : ''}`);
  console.log(`${asks.size} open, ${Object.keys(load(join(base, 'approved.json'), {})).length} approved`);
}

const PAIRS = ['--did', '--not-done', '--see', '--also'];
export async function main(args: string[]): Promise<void> {
  const [file, ...rest] = args, HELP = readFileSync(import.meta.filename, 'utf8').split('\n').slice(1, 12).map((l) => l.slice(3)).join('\n');
  if (!file || args.includes('--help') || args.includes('-h')) { console.log(HELP); return; }
  const base = dirname(resolve(file)), work: [string, string, string][] = []; let text = '', unchecked: string | null = null;
  while (rest.length) {
    const a = rest.shift()!;
    if (PAIRS.includes(a)) { const [k, w] = rest.splice(0, 2); if (k === undefined || w === undefined) throw new Stop(`${a} needs an id and ${a === '--see' ? 'another id' : 'words'}`); work.push([a, k, w]); }
    else if (a === '--look') { const k = rest.shift(); if (!k) throw new Stop('--look needs an id'); work.push([a, k, '-']); }
    else if (a === '--unchecked') { unchecked = rest.shift() ?? null; if (unchecked === null) throw new Stop('--unchecked needs words'); }
    else if (a.startsWith('--') || text) throw new Stop(`${a} is not known here. See --help`);
    else text = a;
  }
  if (text) { if (text !== '-' && !existsSync(text)) throw new Stop(`there is no file ${text}`); return take(file, text === '-' ? readFileSync(0, 'utf8') : readText(text)); }
  const done = readRounds(base), asks = openAsks(done);
  if (!work.length && unchecked === null) return status(base);
  if (!done.length) throw new Stop('There is no round yet. Save the pasted text first');
  for (const [a, k, w] of work) {
    if (a !== '--also' && !asks.has(k)) throw new Stop(`${k} is not open. Open: ${[...asks.keys()].join(' ') || 'nothing'}. Nothing was saved`);
    if (a !== '--see' && !w.trim()) throw new Stop(`${k}: say it in words. Nothing was saved`);
  }
  for (const [a, k, w] of work) {
    const ask = asks.get(k)?.[1];
    if (a === '--also') done.at(-1)!.also[k] = w;
    else if (a === '--see') ask!.see = [...new Set([...(ask!.see || []), w])];
    else if (a === '--look') ask!.look = true;
    else Object.assign(ask!, { did: w, done: a === '--did' });
  }
  if (unchecked !== null) done.at(-1)!.unchecked = unchecked;
  for (const d of done) save(join(base, `rounds/${d.round}.json`), d);
  status(base);
}

if (import.meta.main) start(async () => { const args = process.argv.slice(2); await main(args); if (args[0] && !args[0].startsWith('-')) sayUnread(dirname(resolve(args[0]))); });
