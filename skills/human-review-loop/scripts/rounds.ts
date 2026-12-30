// What the person said and approved, kept in the project between two builds. Used by build.ts and answer.ts.
//   review/rounds/1.json   one file for each answer: what was asked, what was done about it, and how the person closed it
//   review/approved.json   what each approved thing looked like when the person said yes
//   review/kept/           the pictures, sounds and films that belong to both, named after their content
//   review/shown.json      what the last pages showed, so that a yes counts only for what the person really saw
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { day, load, save, sha, sorted } from './common.ts';
import type { Media } from './media.ts';
import type { Approved, Ask, Clip, Item, Kept, Part, Pic, Round, Said, Section, Snapshot } from './types.ts';

const WORDS: Record<string, string> = { name: 'name', name2: 'second name', text: 'text', text2: 'second text', html: 'text', facts: 'numbers', colors: 'colors', cells: 'row', options: 'options' };
const CLIPS = { sounds: 'sound', videos: 'film' } as const;
type Now = { label: string; sha: string; key: string };
type Shown = { label?: string; src: string; pixel?: number };

export const itemsOf = (parts: Part[]): Item[] => parts.flatMap((p) => p.sections.flatMap((s) => s.items));
const asksFor = (i: Item) => !!(i.tick || i.options);
const waits = (p: Part) => p.sections.some((s) => s.items.some(asksFor));
const equal = (a: unknown, b: unknown) => sorted(a ?? null) === sorted(b ?? null);

export function readRounds(base: string): Round[] {
  const dir = join(base, 'rounds'); if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => /^\d+\.json$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b)).map((f) => load(join(dir, f), {} as Round));
}
/** The newest ask about each thing that the person has not closed. */
export const openAsks = (all: Round[]): Map<string, [Round, Ask]> => new Map(all.flatMap((r) => r.asks.filter((a) => !a.closed).map((a): [string, [Round, Ask]] => [a.id, [r, a]])));

// ---- what a thing looks like now
/** The files of a thing. The pictures of its options count too, under their letter. */
function shown(i: Item, kind: 'pics' | 'sounds' | 'videos'): Shown[] {
  const more: (Pic | Clip)[] = kind === 'pics' ? Object.entries(i.options || {}).filter(([, o]) => o.pic).map(([k, o]) => ({ ...o.pic!, label: k })) : [];
  if (kind === 'videos') more.push(...Object.entries(i.options || {}).filter(([, o]) => o.video).map(([k, o]) => ({ ...o.video!, label: k })));
  return [...((i[kind] || []) as (Pic | Clip)[]), ...more].filter((x): x is Shown => !!x.src && !(x as Pic).screen);
}
/** Everything a person judges about a thing. Not: advice, tags, whether it has a tick. */
function snapshot(i: Item, media: Media): Snapshot {
  const s: Snapshot = { words: {} };
  for (const k of Object.keys(WORDS)) { const v = (i as any)[k]; if (k !== 'options' && v && !(Array.isArray(v) && !v.length)) s.words[k] = v; }
  if (i.options) s.words.options = Object.fromEntries(Object.entries(i.options).map(([k, o]) => [k, o.text]));
  for (const kind of ['pics', 'sounds', 'videos'] as const) {
    const l = shown(i, kind).map((x): Kept => ({ label: x.label || '', sha: media.sha(x.src), file: `kept/${media.sha(x.src)}${media.suffix(x.src)}`, ...(x.pixel ? { pixel: true } : {}) }));
    if (l.length) s[kind] = l;
  }
  if (i.own) s.own = i.print;
  return JSON.parse(sorted(s));
}
export const mark = (i: Item, media: Media): string => (i.own ? i.print : sha(sorted(snapshot(i, media)), 8));

/** The snapshot, with copies of its files. New screenshots overwrite the old ones, so these are the only ones left. */
export function keep(i: Item, media: Media, base: string): Snapshot {
  mkdirSync(join(base, 'kept'), { recursive: true });
  for (const x of [...shown(i, 'pics'), ...shown(i, 'sounds'), ...shown(i, 'videos')]) {
    const to = join(base, `kept/${media.sha(x.src)}${media.suffix(x.src)}`); if (!existsSync(to)) writeFileSync(to, media.jobs.get(x.src)!.raw);
  }
  return snapshot(i, media);
}

const onScreen = (i: Item) => !!i.pics?.some((p) => p.screen);
const pictures = (i: Item, media: Media): Now[] => shown(i, 'pics').map((x) => ({ label: x.label || '', sha: media.sha(x.src), key: x.src }));

/** The pictures of now that nobody has seen yet, each with the kept one it replaces.
 *  The last kept picture is the state that was judged; one before it with another label is an older state, such as "Before". */
function pairs(old: Kept[], now: Now[], media: Media): [Kept | null, Now][] {
  const out: [Kept | null, Now][] = [];
  for (const n of now) {
    const same = old.filter((o) => media.same(o, n)), twin = old.find((o) => o.label === n.label) || null, last = old.at(-1) || null;
    if ((last && same.includes(last)) || (twin && same.includes(twin))) continue;
    if (same.length && !twin && now.length > 1) continue; // the older state under a new name
    out.push([twin || (now.length > 1 ? null : last), n]); // one new picture among several replaces nothing: the last old one may show something else
  }
  return out;
}

/** What is no longer as it was: a list of names, and the old words. */
function differences(old: Snapshot, i: Item, media: Media): [string[], string[]] {
  if (old.own && i.own && old.own === i.print) return [[], []];
  const now = snapshot(i, media), what: string[] = [], was: string[] = [];
  for (const [k, name] of Object.entries(WORDS)) {
    const a = old.words[k], b = now.words[k]; if (equal(a, b)) continue;
    if (!what.includes(name)) what.push(name);
    if (k === 'facts' || k === 'colors') was.push(...(a || []).filter((x: unknown) => !(b || []).some((y: unknown) => equal(x, y))).map(([n, v]: [string, unknown]) => `${n}: ${v}`));
    else if (k === 'cells') was.push(...(a || []).filter((x: unknown, n: number) => n >= (b || []).length || b[n] !== x).map(String));
    else if (typeof a === 'string' && k !== 'html') was.push(a.length < 300 ? a : a.slice(0, 300) + '…');
  }
  const kept = onScreen(i) ? [] : old.pics || [], pics = pictures(i, media), p = pairs(kept, pics, media);
  if (p.length || (kept.length && !pics.some((n) => media.same(kept.at(-1)!, n)))) what.push(p.length < 2 ? 'picture' : 'pictures');
  for (const kind of ['sounds', 'videos'] as const) if (!equal((old[kind] || []).map((x) => x.sha).sort(), (now[kind] || []).map((x) => x.sha).sort())) what.push(CLIPS[kind]);
  return [what, was];
}

// ---- putting it on the page
/** Shows the kept picture beside the one of now. The other pictures of the thing stay behind them. */
function sideBySide(i: Item, old: Snapshot, label: string, media: Media, base: string): boolean {
  const p = onScreen(i) ? [] : pairs(old.pics || [], pictures(i, media), media); if (!p.length || !i.pics?.length) return false;
  const changed = new Set(p.map(([, n]) => n.sha)), used = new Set<string>(), front: Pic[] = [];
  for (const [o, n] of p) {
    const q = i.pics.find((x) => x.src && x.label === n.label); if (!q) continue;
    const more = p.length > 1 ? n.label + ': ' : '', pair = p.length > 1 ? n.label : '';
    if (o) { used.add(o.sha); front.push({ ...(o.pixel ? { pixel: 1 } : {}), label: more + label, pair, tag: label, src: existsSync(join(base, o.file)) ? media.add(o.file, i.id) : null }); }
    front.push({ ...q, label: more ? more + 'now' : o || !n.label ? 'Now' : n.label, pair, tag: 'Now', now: 1 });
  }
  const names = new Set(front.map((x) => x.label)), rest = i.pics.filter((x) => x.src && !used.has(media.sha(x.src)) && !changed.has(media.sha(x.src)) && !names.has(x.label));
  i.pics = [...front, ...rest]; return true;
}

/** The same for films: the kept one plays beside the one of now. */
function filmsBeside(i: Item, old: Snapshot, label: string, media: Media, base: string): boolean {
  const now = (i.videos || []).filter((v) => v.src), was = old.videos || [], fresh = now.filter((v) => !was.some((o) => o.sha === media.sha(v.src!))); if (!fresh.length || !was.length) return false;
  const front: Clip[] = [], used = new Set<Clip>();
  for (const v of fresh) {
    const o = was.find((x) => x.label === (v.label || '')) || (now.length > 1 ? null : was.at(-1)!); if (!o || !existsSync(join(base, o.file))) continue;
    const pair = now.length > 1 ? v.label || '' : ''; used.add(v); front.push({ label, pair, tag: label, src: media.add(o.file, i.id) }, { ...v, label: 'Now', pair, tag: 'Now', now: 1 });
  }
  if (!front.length) return false; const rest = i.videos!.filter((v) => !used.has(v)); if (rest.length === 1) delete rest[0]!.pair; i.videos = [...front, ...rest]; return true;
}

const wordsOf = (r: Round, a: Ask): Said => ({ round: r.round, words: a.said, did: a.did || '', ...(a.done === false ? { no: 1 } : {}) });

/** Everything the person has decided on these pages, newest first. A question leaves the page once it is answered, and here it stays. */
function listDecisions(parts: Part[], done: Round[]): void {
  const log = new Map<string, { name: string; said: string[]; date: string; did: string }>();
  for (const r of done) for (const a of r.asks) {
    if (a.decided) { log.delete(a.id); log.set(a.id, { name: a.name || a.id, said: [a.said[0]!.replace(/^[A-Z]: /, ''), ...a.said.slice(1)], date: a.date || r.date, did: '' }); }
    else if (log.has(a.id)) log.get(a.id)!.said.push(...a.said); else continue;
    log.get(a.id)!.did = a.did ? (a.done === false ? 'Not done: ' : '') + a.did : 'Nothing yet';
  }
  if (!log.size) return;
  const items = [...log].reverse().map(([k, d]): Item => ({ id: 'decided-' + k, name: d.name, cells: [d.name, d.said.map((x) => x.replace(/\.+$/, '')).join('; '), d.did, day(d.date)], print: sha(sorted(d), 8) }));
  const mine: Section = { id: 'from-reviews', name: 'From your reviews', cols: ['Question', 'Your answer', 'What became of it', 'When'], items };
  const own = parts.find((p) => p.id === 'decisions');
  if (own) { for (const s of own.sections) if (s.name === own.name) s.name = 'Before'; own.sections.unshift(mine); return; }
  parts.push({ id: 'decisions', name: 'Decisions', group: parts.filter((p) => !waits(p)).at(-1)?.group || 'Behind it', say: 'What you have decided so far.', sections: [mine] });
}

export type Answered = { round: number; news: string; marks: Record<string, string> };

/** Marks what was approved, reopens what has changed since, and puts everything that waits for the person in front. */
export async function putOnPage(parts: Part[], media: Media, base: string, warnings: string[]): Promise<Answered> {
  const done = readRounds(base); listDecisions(parts, done);
  const yes = load<Record<string, Approved>>(join(base, 'approved.json'), {}), here = new Map(itemsOf(parts).map((i) => [i.id, i])), asks = openAsks(done);
  const now = new Map([...here].map(([k, i]) => [k, mark(i, media)]));
  await media.compareFirst([...Object.entries(yes), ...[...asks].filter(([, [, a]]) => a.was).map(([k, [, a]]): [string, Snapshot] => [k, a.was!])]
    .flatMap(([k, s]) => (here.has(k) ? (s.pics || []).flatMap((o) => pictures(here.get(k)!, media).map((n): [Kept, string] => [o, n.key])) : [])));
  const first: string[] = [], asked: string[] = [], extra: Item[] = []; let quiet = 0;

  for (const [k, a] of Object.entries(yes)) {
    if (asks.has(k)) continue;
    // a reason counts for changes after the last yes, not for ever
    const why = [...done].reverse().find((r) => r.round >= a.round && k in (r.also || {}))?.also[k] || ''; const i = here.get(k);
    if (!i) {
      const pics = (a.pics || []).slice(-1).filter((p) => existsSync(join(base, p.file))).map((p): Pic => ({ label: p.label || 'You approved this', src: media.add(p.file, k), ...(p.pixel ? { pixel: 1 } : {}) }));
      const gone: Item = { id: k, name: a.words.name || k, tick: true, lost: { round: a.round, gone: 1, why }, ...(pics.length ? { pics } : {}), print: '' }; extra.push(gone); first.push(k);
      if (!why) warnings.push(`${k}: the person approved "${gone.name}" in round ${a.round}, and it is not on the page any more. Bring it back, or say why with: answer.ts ... --also ${k} "why"`);
      const { print: _, ...rest } = gone; gone.print = sha(sorted(rest), 8); continue;
    }
    const [what, was] = differences(a, i, media);
    if (!what.length) { quiet++; delete i.tick; i.yes = a.round; i.tag ||= `Your yes, ${day(a.date)}`; continue; }
    i.tick = true; i.lost = { round: a.round, what, was, why }; first.push(k);
    sideBySide(i, a, 'You approved this', media, base); filmsBeside(i, a, 'You approved this', media, base); i.print = sha(i.print + sorted(i.lost), 8);
    const kept = a.pics?.at(-1)?.file;
    if (!why) warnings.push(`${k}: the person approved this in round ${a.round}, and it has changed since (${what.join(', ')}). Not on purpose? Put it back${kept ? ` (review/${kept})` : ''}. On purpose? Say why with: answer.ts ... --also ${k} "why"`);
  }

  for (const [k, [r, a]] of asks) {
    const line = done.flatMap((x) => (x.round >= (a.since ?? r.round) ? x.asks.filter((b) => b.id === k).map((b) => wordsOf(x, b)) : [])); let i = here.get(k);
    if (!a.did) warnings.push(`${k}: asked in round ${r.round}, and nothing says what was done. answer.ts ... --did ${k} "what"`);
    else if (line.length > 1) warnings.push(`${k}: asked for ${line.length} times now. Before the next try, go back to the last good state and write down how you understand it`);
    if (!i) {
      i = { id: k, name: a.name || k, print: '' }; extra.push(i);
      const pics = (a.see || []).flatMap((x) => { const t = here.get(x), p = t?.pics?.findLast((q) => q.src); return t && p ? [{ ...p, label: t.name }] : []; }); if (pics.length) i.pics = pics;
      const { print: _, ...rest } = i; i.print = sha(sorted(rest), 8);
    } else {
      if (i.options && a.mark === now.get(k)) warnings.push(`${k}: answered in round ${r.round}, and still a question on the page. Take it out of the content`);
      if (a.was) {
        const seen = [sideBySide, filmsBeside].map((f) => f(i!, a.was!, 'When you wrote this', media, base)).some(Boolean);
        if (a.did && a.done !== false && !seen && !differences(a.was, i, media)[0].length) warnings.push(`${k}: you say it is done, and it still looks exactly as it did when the comment was written`);
      }
    }
    if (a.see) i.see = a.see.filter((x) => here.has(x));
    i.said = line; if (a.did) i.tick = true;
    i.print = sha(i.print + sorted(line), 8); asked.push(k);
  }
  const rank = (k: string) => { const a = asks.get(k)![1]; return (a.done !== false ? 2 : 0) + (a.did ? 1 : 0); }; asked.sort((a, b) => rank(a) - rank(b));

  const things = (n: number) => `${n} thing${n === 1 ? '' : 's'}`, said: string[] = [];
  if (asked.length) {
    const no = asked.filter((k) => asks.get(k)![1].done === false).length, wait = asked.filter((k) => !asks.get(k)![1].did).length;
    said.push(`You asked for ${things(asked.length)}: ` + [`${asked.length - no - wait} done`, no && `${no} not done`, wait && `${wait} still to do`].filter(Boolean).join(', ') + '.');
  }
  if (first.length) said.push(`${things(first.length)} you approved ${first.length === 1 ? 'has' : 'have'} changed since.`);
  if (quiet) said.push(`${things(quiet)} you approved ${quiet === 1 ? 'is' : 'are'} unchanged and folded away.`);
  const skipped = done.at(-1)?.unchecked; if (skipped) said.push(`Not checked: ${skipped.replace(/\.+$/, '')}.`);
  if (first.length || asked.length) parts.unshift({
    id: 'this-round', name: 'Look here first', group: parts.find(waits)?.group || 'Your turn', say: 'What you approved and has changed, and what you asked for.',
    sections: [{ id: 'all', name: 'Look here first', items: extra, refs: [...first, ...asked], lost: first.length }],
  });
  return { round: (done.at(-1)?.round || 0) + 1, news: said.join(' '), marks: Object.fromEntries([...now].filter(([k]) => here.get(k)!.tick)) };
}

/** A code such as I1 means nothing to a person when the page has no such thing. */
export function strangers(parts: Part[]): string[] {
  const all = itemsOf(parts), known = new Set(all.flatMap((i) => [i.id, i.id.replace(/^decided-/, '')]));
  return all.flatMap((i) => {
    const text = [i.text, i.text2, i.why, asksFor(i) && !i.auto && i.html?.replace(/<(pre|code)>.*?<\/\1>|<[^>]+>/gs, ' '), i.lost?.why, ...(i.said || []).map((s) => s.did), ...Object.values(i.options || {}).map((o) => o.text)].filter(Boolean).join(' ');
    const codes = [...new Set([...text.matchAll(/(?<![\p{L}\p{N}_/#.@-])[A-Z]{1,2}\d+(?![\p{L}\p{N}_]|[-.]\p{N})/gu)].map((m) => m[0]))].filter((c) => !known.has(c)); return codes.length ? [`${i.id} (${codes.join(', ')})`] : [];
  });
}

/** The last ten pages. An answer names its page, so a yes to an old page is not taken for a yes to the new one. */
export function remember(base: string, code: string, marks: Record<string, string>): void {
  const old = Object.entries(load<Record<string, Record<string, string>>>(join(base, 'shown.json'), {})).filter(([k]) => k !== code);
  save(join(base, 'shown.json'), Object.fromEntries([...old, [code, marks]].slice(-10)));
}
