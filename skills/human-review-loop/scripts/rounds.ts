// What the person said and approved, kept in the project between two builds. Used by build.ts and answer.ts.
//   review/rounds/1.json   one file for each answer: what was asked, what was done about it, and how the person closed it
//   review/approved.json   what each approved thing looked like when the person said yes
//   review/kept/           the pictures, sounds and films that belong to both, named after their content
//   review/shown.json      what the last pages showed, so that a yes counts only for what the person really saw
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { day, load, save, sha, sorted } from './common.ts';
import type { Media } from './media.ts';
import type { Approved, Ask, Clip, Item, Kept, Part, Past, Pic, Round, Said, Section, Settled, Snapshot } from './types.ts';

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
    if (!o && q.pair && q.tag) { front.push(q); continue; } // a new pair says itself which of its two pictures is the old one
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
const SPOT = /^At (\d+)% from the left, (\d+)% from the top(?: of "(.*?)")?: ([\s\S]*)$/;
const keptPic = (o: Kept, label: string, media: Media, base: string, where: string): Pic | null => (existsSync(join(base, o.file)) ? { ...(o.pixel ? { pixel: 1 } : {}), label, src: media.add(o.file, where) } : null);
/** The kept picture a comment points at. The page calls a changed picture "Shop: now", or only "Now" when no other one changed. before: what the page compared it with. */
function pointedAt(old: Kept[], label?: string, before: Kept[] = []): Kept | undefined {
  if (!label) return old.length === 1 ? old[0] : undefined;
  const o = old.find((o) => o.label === label) || old.find((o) => `${o.label}: now` === label) || (old.length === 1 && /^(Now|1)$/.test(label) ? old[0] : undefined); if (o || label !== 'Now' || !before.length) return o;
  const fresh = old.filter((x) => !before.some((y) => y.sha === x.sha)); return fresh.length === 1 ? fresh[0] : undefined;
}
/** Takes "At 55% from the left ..." out of the words, and says on which kept picture that spot is. What can't be placed stays in words. */
function spotsOf(s: Said, a: Ask, before?: Snapshot): Map<string, NonNullable<Pic['pins']>> {
  const on = new Map<string, NonNullable<Pic['pins']>>(), rest: string[] = [], spots: NonNullable<Said['spots']> = [];
  for (const w of s.words) {
    const m = w.match(SPOT), o = m && pointedAt(a.was?.pics || [], m[3], before?.pics); if (!o) { rest.push(w); continue; }
    spots.push({ n: spots.length + 1, t: m[4]! }); on.set(o.sha, [...(on.get(o.sha) || []), [+m[1]!, +m[2]!, spots.length]]);
  }
  s.words = rest; if (spots.length) s.spots = spots; return on;
}
/** The ring stands on the old picture. Did that one not change, it is still the one of now. */
function ring(i: Item, a: Ask, on: Map<string, NonNullable<Pic['pins']>>, media: Media, base: string): void {
  for (const [id, pins] of on) {
    const there = (i.pics || []).filter((p) => p.src && media.sha(p.src) === id), p = there.find((x) => x.tag && !x.now) || there[0]; if (p) { p.pins = pins; continue; }
    const o = a.was!.pics!.find((x) => x.sha === id)!, tag = 'When you wrote this', pic = keptPic(o, o.label ? `${o.label}: ${tag}` : tag, media, base, i.id); if (pic) i.pics = [{ ...pic, tag, pair: o.label, pins }, ...(i.pics || [])];
  }
}

/** Everything the person has decided on these pages, newest first. A question leaves the page once it is answered, and here it stays. */
function listDecisions(parts: Part[], done: Round[], media: Media, base: string): void {
  const log = new Map<string, { name: string; said: string[]; date: string; did: string; why?: string }>(), chosen = new Map<string, Kept>();
  for (const r of done) for (const a of r.asks) {
    if (a.decided) { const pic = a.was?.pics?.find((p) => p.label === a.decided); if (pic) chosen.set(a.id, pic); else chosen.delete(a.id); log.delete(a.id); log.set(a.id, { name: a.name || a.id, said: [a.said[0]!.replace(/^[A-Z]: /, ''), ...a.said.slice(1)], date: a.date || r.date, did: '', ...(a.why ? { why: !a.advice || a.advice === a.decided ? a.why : `The advice was ${a.advice}: ${a.why}` } : {}) }); }
    else if (log.has(a.id)) log.get(a.id)!.said.push(...a.said); else continue;
    log.get(a.id)!.did = a.did ? (a.done === false ? 'Not done: ' : '') + a.did : 'Nothing yet';
  }
  if (!log.size) return;
  const items = [...log].reverse().map(([k, d]): Item => ({ id: 'decided-' + k, name: d.name, cells: [d.name, d.said.map((x) => x.replace(/\.+$/, '')).join('; '), d.did, day(d.date)], ...(d.why ? { why: d.why } : {}), print: sha(sorted(d), 8) }));
  for (const i of items) { const o = chosen.get(i.id.slice(8)), pic = o && keptPic(o, '', media, base, i.id); if (pic) i.chosen = pic; }
  const mine: Section = { id: 'from-reviews', name: 'From your reviews', cols: ['Question', 'Your answer', 'What became of it', 'When'], items };
  const own = parts.find((p) => p.id === 'decisions');
  if (own) { for (const s of own.sections) if (s.name === own.name) s.name = 'Before'; own.sections.unshift(mine); return; }
  parts.push({ id: 'decisions', name: 'Decisions', group: parts.filter((p) => !waits(p)).at(-1)?.group || 'Behind it', say: 'What you have decided so far.', sections: [mine] });
}

const MEDIA = /^(pictures?|sound|film)$/;
/** Whoever chose or asked has said what they want, so a thing that was done needs no second yes. It only comes back when there is something new to judge:
 *  it was not done, it was asked for before and was wrong, nobody has seen its new picture, sound or film, nothing shows that it was done, or the agent wants a look. */
function needsNoYes(a: Ask, i: Item | undefined, times: number, now: string | undefined, media: Media): boolean {
  if (!a.did || a.done === false || a.look || (i?.options && (!a.decided || a.mark !== now))) return false; // new options are a new question
  if (a.decided && a.said.length < 2) return true; if (times > 1) return false; if (!i || !a.was) return true;
  const [what] = differences(a.was, i, media); if (what.some((w) => MEDIA.test(w))) return false;
  return !!(what.length || a.see?.length || a.decided);
}

/** The things that wait anyway and show what became of this comment. It is shown there, so that one subject waits once. A plain choice is done and needs no place. */
function joins(k: string, a: Ask, here: Map<string, Item>, media: Media): Item[] {
  const i = here.get(k); if (!a.did || (a.decided && a.said.length < 2 && a.done !== false && !a.look) || i?.options) return [];
  const all = (a.see || []).flatMap((x) => { const t = here.get(x); return t && x !== k && !t.yes && !t.joined && asksFor(t) && (!t.said || (!!t.said.at(-1)!.did && !!t.said.at(-1)!.no === (a.done === false))) ? [t] : []; });
  // a new picture of its own has to be looked at as well, unless a question about it is still open
  if (i && a.was && !all.some((t) => t.options) && differences(a.was, i, media)[0].some((w) => MEDIA.test(w))) return []; return all;
}
/** Its own name, without the part of the page it stood in. */
const nameOf = (k: string, a: Ask): string => a.was?.words.name || a.name || k;
/** Adds a comment about the same subject to what a thing shows already. of: its name, needed when there are several. */
function addSaid(t: Item, line: Said[], of: string, names: Map<Item, string>): void {
  const old = t.said, was = names.get(t) || t.name; names.set(t, of); if (!old) { t.said = line; return; }
  const a = old.at(-1)!, b = line.at(-1)!, name = (s: Said, n: string): Said => (old.length && !joinedTwice.has(s) ? { ...s, words: s.words.map((w) => `${n}: ${w}`), did: `${n}: ${s.did}` } : s), [x, y] = [name(a, was), name(b, of)];
  const both: Said = { ...x, round: Math.max(x.round, y.round), words: [...x.words, ...y.words], did: `${x.did}\n${y.did}`, ...(x.spots || y.spots ? { spots: [...(x.spots || []), ...(y.spots || [])] } : {}), ...(x.was || y.was ? { was: [...(x.was || []), ...(y.was || [])] } : {}) };
  joinedTwice.add(both); t.said = [...[...old.slice(0, -1), ...line.slice(0, -1)].sort((p, q) => p.round - q.round), both];
}
const joinedTwice = new WeakSet<Said>();

const DULL = new Set('the and for you your like want how what which should does this that with are is it its do of to in on a an i we our be can now new look looks'.split(' '));
const wordsIn = (t: string) => new Set((t.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || []).filter((w) => w.length > 1 && !DULL.has(w)));
/** Two things that both wait and look like one subject, although nothing links them: nearly the same name, or the same new picture. */
function twins(asked: Item[], waiting: Item[], media: Media): string[] {
  const pics = (i: Item) => new Set([...(i.pics || []).filter((p) => p.src && (!p.tag || p.now)).map((p) => media.sha(p.src!)), ...Object.values(i.options || {}).flatMap((o) => (o.pic?.src ? [media.sha(o.pic.src)] : []))]), seen = new Map(waiting.map((w) => [w, [wordsIn(w.name), pics(w)] as const]));
  return asked.flatMap((i) => {
    const [name, own] = [wordsIn(i.name), pics(i)];
    return waiting.flatMap((w) => { if (w === i || asked.includes(w)) return []; const [n, p] = seen.get(w)!, both = [...name].filter((x) => n.has(x)).length, few = Math.min(name.size, n.size); return (few > 1 && both / few >= .8) || [...own].some((s) => p.has(s)) ? [`${i.id} and ${w.id} look like the same subject, and both wait for the person. Is it one? Say where it goes on: answer.ts ... --see ${i.id} ${w.id}. Or give ${i.id} itself the "options" and take ${w.id} out`] : []; });
  });
}

export type Answered = { round: number; news: string; unchecked: string; marks: Record<string, string>; settled: Settled[] };

/** In shown.json: what the page listed as done. The next answer closes it, unless it says something else about it. */
export const DONE = 'done ', JOINED = 'joined ';
/** Marks what was approved, reopens what has changed since, and puts everything that waits for the person in front. */
export async function putOnPage(parts: Part[], media: Media, base: string, warnings: string[]): Promise<Answered> {
  const done = readRounds(base); listDecisions(parts, done, media, base);
  const yes = load<Record<string, Approved>>(join(base, 'approved.json'), {}), here = new Map(itemsOf(parts).map((i) => [i.id, i])), asks = openAsks(done);
  const now = new Map([...here].map(([k, i]) => [k, mark(i, media)]));
  await media.compareFirst([...Object.entries(yes), ...[...asks].filter(([, [, a]]) => a.was).map(([k, [, a]]): [string, Snapshot] => [k, a.was!])]
    .flatMap(([k, s]) => (here.has(k) ? (s.pics || []).flatMap((o) => pictures(here.get(k)!, media).map((n): [Kept, string] => [o, n.key])) : [])));
  /** What a thing looked like in the rounds before the last one. */
  const old = (all: [Round, Ask][], line: Said[], spots: ReturnType<typeof spotsOf>[], k: string) => all.slice(0, -1).forEach(([, b], n) => { const l = b.was?.pics || [], o = l.find((x) => spots[n]!.has(x.sha)) || l.at(-1), pic = o && keptPic(o, o.label, media, base, k), pins = o && spots[n]!.get(o.sha); if (pic) line[n]!.pic = { ...pic, ...(pins ? { pins } : {}) }; });
  const first: string[] = [], asked: string[] = [], extra: Item[] = [], settled: Settled[] = []; let quiet = 0;

  for (const [k, a] of Object.entries(yes)) {
    if (asks.has(k)) continue;
    // a reason counts for changes after the last yes, not for ever
    const why = [...done].reverse().find((r) => r.round >= a.round && k in (r.also || {}))?.also[k] || ''; const i = here.get(k);
    if (!i) {
      const pics = (a.pics || []).slice(-1).filter((p) => existsSync(join(base, p.file))).map((p): Pic => ({ label: p.label || (a.asked ? 'As you asked' : 'You approved this'), src: media.add(p.file, k), ...(p.pixel ? { pixel: 1 } : {}) }));
      const gone: Item = { id: k, name: a.words.name || k, tick: true, lost: { round: a.asked ?? a.round, ...(a.asked ? { asked: 1 } : {}), gone: 1, why }, ...(pics.length ? { pics } : {}), print: '' }; extra.push(gone); first.push(k);
      if (!why) warnings.push(`${k}: ${a.asked ? `"${gone.name}" was done as the person asked in round ${a.asked}` : `the person approved "${gone.name}" in round ${a.round}`}, and it is not on the page any more. Bring it back, or say why with: answer.ts ... --also ${k} "why"`);
      const { print: _, ...rest } = gone; gone.print = sha(sorted(rest), 8); continue;
    }
    const [what, was] = differences(a, i, media);
    if (!what.length) { quiet++; delete i.tick; i.yes = a.round; i.tag ||= `${a.asked ? 'As you asked' : 'Your yes'}, ${day(a.date)}`; if (a.asked) i.settled = 1; continue; }
    i.tick = true; i.lost = { round: a.asked ?? a.round, ...(a.asked ? { asked: 1 } : {}), what, was, why }; const label = a.asked ? 'As you asked' : 'You approved this'; first.push(k);
    sideBySide(i, a, label, media, base); filmsBeside(i, a, label, media, base); i.print = sha(i.print + sorted(i.lost), 8);
    const kept = a.pics?.at(-1)?.file;
    if (!why) warnings.push(`${k}: ${a.asked ? `this was done as the person asked in round ${a.asked}` : `the person approved this in round ${a.round}`}, and it has changed since (${what.join(', ')}). Not on purpose? Put it back${kept ? ` (review/${kept})` : ''}. On purpose? Say why with: answer.ts ... --also ${k} "why"`);
  }

  const joined = new Map<string, Item[]>(), names = new Map<Item, string>(), place: string[] = [], alone: Item[] = [], linked = (a: Ask) => +!!a.see?.length; // what may join another thing comes last, when it is known which of them wait
  for (const [k, [r, a]] of [...asks].sort(([, [, a]], [, [, b]]) => linked(a) - linked(b))) {
    const all = done.flatMap((x) => (x.round >= (a.since ?? r.round) ? x.asks.filter((b) => b.id === k || a.same?.includes(b.id)).map((b): [Round, Ask] => [x, b]) : [])), line = all.map(([x, b]) => wordsOf(x, b)), print = sorted(line), spots = line.map((s, n) => spotsOf(s, all[n]![1], all[n - 1]?.[1].was || all[n]![1].approved)); let i = here.get(k);
    const at = joins(k, a, here, media);
    if (at.length) {
      const before = a.was && i ? differences(a.was, i, media)[1] : []; if (before.length) line.at(-1)!.was = before;
      old(all, line, spots, k); joined.set(k, at); asked.push(k);
      for (const t of at) {
        const n = t.said?.at(-1)?.spots?.length || 0, own = structuredClone(line); own.at(-1)!.spots?.forEach((s) => (s.n += n));
        ring(t, a, new Map([...spots.at(-1)!].map(([id, p]) => [id, p.map(([x, y, m]) => [x, y, m + n])])), media, base); for (const p of t.pics || []) if (p.tag && !p.now && /^[A-Z]$/.test(p.pair || '')) p.pair = `The old ${p.pair}`; // not the A of this question
        addSaid(t, own, nameOf(k, a), names);
        const more = (a.see || []).filter((x) => here.has(x) && x !== t.id && !at.includes(here.get(x)!)); if (more.length) t.see = [...new Set([...(t.see || []), ...more])];
        t.print = sha(t.print + print, 8); if (!place.includes(t.id)) place.push(t.id);
      }
      if (i) { i.said = line; i.see = at.map((t) => t.id); i.joined = i.see; delete i.tick; i.print = sha(i.print + print, 8); } continue;
    }
    if (needsNoYes(a, i, all.length, now.get(k), media)) {
      const home = i ? k : here.has('decided-' + k) ? 'decided-' + k : '', see = (a.see || []).filter((x) => here.has(x) && x !== home), words = a.said.map((w) => w.replace(SPOT, '$4').replace(/^About: .*$/, '').replace(a.decided ? /^[A-Z]: / : /(?!)/, '')).filter(Boolean).join('\n');
      settled.push({ of: k, name: nameOf(k, a), said: words, did: a.did!, ...(home ? { id: home } : {}), ...(see.length ? { see } : {}) }); if (!i) continue;
      if (i.options) { warnings.push(`${k}: answered in round ${r.round}, and still a question on the page. Take it out of the content`); delete i.options; delete i.advice; }
      const [, was] = a.was ? differences(a.was, i, media) : [[], []]; if (was.length) line.at(-1)!.was = was;
      ring(i, a, spots.at(-1)!, media, base); if (see.length) i.see = see; delete i.tick; Object.assign(i, { said: line, settled: 1, yes: r.round }); i.tag ||= `As you asked, ${day(a.date || r.date)}`; i.print = sha(i.print + print, 8); continue;
    }
    if (!a.did) warnings.push(`${k}: asked in round ${r.round}, and nothing says what was done. answer.ts ... --did ${k} "what"`);
    else if (line.length > 1) warnings.push(`${k}: asked for ${line.length} times now. Before the next try, go back to the last good state and write down how you understand it. Can it be meant in more than one way? Then make two or three versions, and give the thing "options"`);
    if (!i) {
      i = { id: k, name: a.name || k, print: '' }; extra.push(i);
      // all of the result, not one picture of it: whoever asked for eight rooms wants to see eight
      const from = (a.see || []).flatMap((x) => here.get(x) || []), named = <T extends { label?: string }>(t: Item, l: T[]): T[] => l.map((x) => ({ ...x, label: l.length === 1 || !x.label ? t.name : from.length > 1 ? `${t.name}: ${x.label}` : x.label }));
      const pics = from.flatMap((t) => named(t, (t.pics || []).filter((p) => p.src))), videos = from.flatMap((t) => (from.length > 1 && (t.videos || []).length > 1 ? (t.videos || []).map((v) => ({ ...v, pair: [t.name, v.pair].filter(Boolean).join(': ') })) : t.videos || [])), sounds = from.flatMap((t) => named(t, t.sounds || []));
      if (pics.length) i.pics = pics; if (videos.length) i.videos = videos; if (sounds.length) i.sounds = sounds;
      const { print: _, ...rest } = i; i.print = sha(sorted(rest), 8);
    } else {
      if (i.options && a.mark === now.get(k)) warnings.push(`${k}: answered in round ${r.round}, and still a question on the page. Take it out of the content`);
      if (a.was) {
        const seen = [sideBySide, filmsBeside].map((f) => f(i!, a.was!, 'When you wrote this', media, base)).some(Boolean), [what, was] = seen ? [[], []] : differences(a.was, i, media);
        if (a.did && was.length) line.at(-1)!.was = was;
        if (a.did && a.done !== false && !seen && !what.length) warnings.push(`${k}: you say it is done, and it still looks exactly as it did when the comment was written. Can it be seen somewhere else? Say where: answer.ts ... --see ${k} <id>`);
      }
    }
    if (a.see) i.see = a.see.filter((x) => here.has(x));
    ring(i, a, spots.at(-1)!, media, base);
    old(all, line, spots, k);
    i.said = line; if (i.options) delete i.tick; else if (a.did) i.tick = true; alone.push(i); place.push(k);
    i.print = sha(i.print + print, 8); asked.push(k); // made of the words as they were saved, so that a new look of the page takes no answer away
  }
  const all = new Map([...here, ...extra.map((i): [string, Item] => [i.id, i])]), rank = (k: string) => { const s = all.get(k)!.said!.at(-1)!; return (s.no ? 0 : 2) + (s.did ? 1 : 0); }; place.sort((a, b) => rank(a) - rank(b));
  warnings.push(...twins(alone, [...here.values()].filter((i) => asksFor(i) && !i.yes), media));

  const things = (n: number) => `${n} thing${n === 1 ? '' : 's'}`, said: string[] = [];
  const total = asked.length + settled.length;
  if (total) {
    const no = asked.filter((k) => asks.get(k)![1].done === false).length, wait = asked.filter((k) => !asks.get(k)![1].did).length;
    said.push(`You asked for ${things(total)}: ` + [`${total - no - wait} done`, no && `${no} not done`, wait && `${wait} still to do`].filter(Boolean).join(', ') + '.');
  }
  if (first.length) said.push(`${things(first.length)} you approved ${first.length === 1 ? 'has' : 'have'} changed since.`);
  if (quiet) said.push(`${things(quiet)} you approved ${quiet === 1 ? 'is' : 'are'} unchanged and folded away.`);
  const skipped = done.at(-1)?.unchecked; if (skipped) said.push(`Not checked: ${skipped.replace(/\.+$/, '')}.`);
  if (first.length || place.length) parts.unshift({
    id: 'this-round', name: 'Look here first', group: parts.find(waits)?.group || 'Your turn', say: 'What you approved and has changed, and what you asked for.',
    sections: [{ id: 'all', name: 'Look here first', items: extra, refs: [...new Set([...first, ...place])], lost: first.length }],
  });
  return { round: (done.at(-1)?.round || 0) + 1, news: said.join(' '), unchecked: skipped || '', settled, marks: { ...Object.fromEntries([...now].filter(([k]) => here.get(k)!.tick)), ...Object.fromEntries(settled.map((s) => [DONE + s.of, now.get(s.of) || 'gone'])), ...Object.fromEntries([...joined].map(([k, l]) => [JOINED + k, l.map((t) => t.id).join(' ')])) } };
}

const CODE = /(?<![\p{L}\p{N}_/#.@-])[A-Z]{1,2}\d+(?![\p{L}\p{N}_]|[-.]\p{N})/gu;
const codesIn = (t: string) => [...new Set([...t.matchAll(CODE)].map((m) => m[0]))];

/** A code such as I1 means nothing to a person when the page has no such thing. What is known about it from "past", from the rounds and from the numbers that were used goes on the page, behind its name.
 *  lost: codes that nothing explains, although the page or its rounds count in the same way. other: they may be a paper size or a key on the keyboard. */
export function explain(parts: Part[], given: (Past & { plain?: boolean })[], media: Media, base: string, settled: Settled[] = []): { past: Past[]; lost: string[]; other: string[] } {
  const all = itemsOf(parts), known = new Map(all.flatMap((i): [string, Item][] => [[i.id.replace(/^decided-/, ''), i], [i.id, i]])), own = new Map(given.map((p) => [p.id, p])), used = load<Record<string, string>>(join(base, 'used-numbers.json'), {});
  const asks = new Map(readRounds(base).flatMap((r) => r.asks.map((a): [string, [Round, Ask]] => [a.id, [r, a]]))), past = new Map<string, Past>(), lost: string[] = [], other: string[] = [];
  const series = new Set([...known.keys(), ...own.keys(), ...asks.keys(), ...Object.keys(used)].flatMap((k) => k.match(/^([A-Z]{1,2})\d+$/)?.[1] ?? []));
  // a thing on the page, or one that the rounds know, only gets what changed it later
  for (const p of given) { const i = known.get(p.id); if (i) { if (p.later) i.later = p.later; } else if (p.name && !p.plain) past.set(p.id, p); }
  const find = (code: string): boolean => {
    if (known.has(code) || own.get(code)?.plain || past.has(code)) return true; const [r, a] = asks.get(code) || [], later = own.get(code)?.later, more = later ? { later } : {};
    if (!a || !r) { if (used[code]) past.set(code, { id: code, name: used[code], ...more }); return !!used[code]; }
    const l = a.was?.pics || [], o = l.find((x) => x.label === a.decided) || l.at(-1), pic = o && keptPic(o, '', media, base, code), said = a.said.map((w) => w.replace(SPOT, '$4').replace(/^[A-Z]: /, '')).join('\n');
    past.set(code, { id: code, name: a.was?.words.name || a.name || code, answer: said, when: `Round ${r.round}, ${day(a.date || r.date)}`, ...(a.did ? { text: a.did } : {}), ...(pic ? { pic } : {}), ...more }); return true;
  };
  const rows = settled.filter((s) => !known.get(s.of)?.said).map((s) => ({ id: s.of, name: s.name, print: '', said: [{ round: 0, words: [s.said], did: s.did }] }) as Item);
  for (const i of [...all, ...rows]) {
    const mine = [i.text, i.text2, i.why, asksFor(i) && !i.auto && i.html?.replace(/<(pre|code)>.*?<\/\1>|<[^>]+>/gs, ' '), i.lost?.why, i.later, ...(i.said || []).map((s) => s.did), ...Object.values(i.options || {}).map((o) => o.text)].filter(Boolean).join(' ');
    codesIn((i.said || []).flatMap((s) => [...s.words, ...(s.spots || []).map((x) => x.t)]).join(' ')).forEach(find); // the person's own words: named if anything is known, and never a mistake
    const not = codesIn(mine).filter((c) => !find(c)), sure = not.filter((c) => series.has(c.replace(/\d+/, ''))), rest = not.filter((c) => !sure.includes(c));
    if (sure.length) lost.push(`${i.id} (${sure.join(', ')})`); if (rest.length) other.push(`${i.id} (${rest.join(', ')})`);
  }
  return { past: [...past.values()], lost, other };
}

/** The last ten pages. An answer names its page, so a yes to an old page is not taken for a yes to the new one. */
export function remember(base: string, code: string, marks: Record<string, string>): void {
  const old = Object.entries(load<Record<string, Record<string, string>>>(join(base, 'shown.json'), {})).filter(([k]) => k !== code);
  save(join(base, 'shown.json'), Object.fromEntries([...old, [code, marks]].slice(-10)));
}
