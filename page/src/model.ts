// What is on the page. The builder puts it in #data, and the pictures, sounds and films in #media.
import type { Clip, Item as Built, PageData, Part as BuiltPart, Past, Pic, Section as BuiltSection, Tree as BuiltTree } from '../../skills/human-review-loop/scripts/types.ts';

export type Tree = BuiltTree & { home: Section; all: string[]; key: string; words: string };
/** of: the section where these things live, when this one only gathers what waits for the person. */
export type Section = Omit<BuiltSection, 'items' | 'trees'> & { key: string; items: Item[]; trees?: Tree[]; part: Part; of?: Section };
export type Kind = 'questions' | 'done' | 'changed' | 'new';
export type Part = Omit<BuiltPart, 'sections'> & { sections: Section[]; turn?: Kind };
export type Item = Built & { part: Part; section: Section };
export type { Clip, Past, Pic };

const json = (id: string) => { const e = document.getElementById(id); return e ? JSON.parse(e.textContent!) : null; };
export const D = json('data') as Omit<PageData, 'parts'> & { parts: Part[] };
export const media = json('media') as Record<string, string>;
/** Only there when serve.ts shows the page: then answers go to the agent directly. */
export const live = json('live') as { draft: unknown } | null;

export const items = new Map<string, Item>();
for (const p of D.parts) for (const s of p.sections) {
  s.key = p.id + '/' + s.id; s.part = p;
  for (const i of s.items) { i.part = p; i.section = s; items.set(i.id, i); }
}
/** The first part shows things that live in other parts: what the person approved and has changed, and what they asked for. */
export const round = D.parts.find((p) => p.sections[0]!.refs) || null;
if (round) round.sections[0]!.items = round.sections[0]!.refs!.map((id) => items.get(id)!);

export const itemsOf = (p: Part): Item[] => p.sections.flatMap((s) => s.items);
export const asks = (i: Item): boolean => !!(i.options || i.tick);
/** Why nothing is asked about it any more. */
export const fineNow = (i: Item): string => (i.settled ? 'As you asked' : 'Your yes');
export const waits = (p: Part): boolean => itemsOf(p).some(asks);

// ---- codes in texts
/** An answered question lives on in the list of decisions. Its code there is still the one the person knows. */
export const codeOf = (i: Item): string => i.id.replace(/^decided-/, '');
/** What the texts name and the page does not have. */
const past = new Map((D.past || []).map((p) => [p.id, p]));
const named = (code: string): Item | Past | undefined => { const i = items.get(code); return i?.options ? i : items.get('decided-' + code) || i || past.get(code); };
export const thing = (id: string): Item | Past | undefined => items.get(id) || past.get(id);
export const onPage = (x?: Item | Past): x is Item => !!x && 'section' in x;
/** Only what looks like a code: D3, C-gull, level-2. An id such as "crab" is also a word. */
const isCode = (w: string) => (/\p{L}/u.test(w) && /\d/.test(w)) || /^[A-Z][^-]*-/.test(w);
/** A text in pieces: words, and the things whose code stands between them. */
export function inWords(t: unknown, of = ''): (string | { code: string; i: Item | Past })[] {
  const text = String(t ?? ''), out: (string | { code: string; i: Item | Past })[] = []; let done = 0;
  for (const m of text.matchAll(/(?<![\p{L}\p{N}_/#.@-])#?[A-Za-z0-9][\p{L}\p{N}_.\-+~]*/gu)) {
    const code = m[0].replace(/^#|[.\-+~]+$/g, ''), i = code !== of && isCode(code) ? named(code) : undefined; if (!i || i.id === of) continue;
    out.push(text.slice(done, m.index), { code, i }); done = m.index + (m[0][0] === '#' ? 1 : 0) + code.length;
  }
  return [...out, text.slice(done)];
}

// ---- pictures
export const shape = (p: Pic): number => (p.w && p.h ? p.w / p.h : 1);
export const isLong = (p: Pic): boolean => !!p.w && p.h! / p.w > 2.4;
export const allPics = (i: Item): Pic[] => [...(i.pics || []), ...Object.entries(i.options || {}).filter(([, o]) => o.pic).map(([k, o]) => ({ ...o.pic!, label: k }))];
/** What an earlier round looked like. It can be seen large, and nobody can point at it any more. */
export const oldPics = (i: Item): Pic[] => (i.said || []).slice(0, -1).flatMap((r) => (r.pic ? [{ ...r.pic, label: 'Round ' + r.round, pair: undefined }] : []));
/** The part of a tall picture around the spots, so that they can be seen without opening it: where it begins, and how much of the height it is. */
export function closeUp(l: { p: Pic }[]): { top: number; part: number } | null {
  const pins = l.flatMap(({ p }) => p.pins || []), first = l.find(({ p }) => p.src)?.p; if (!pins.length || !first || shape(first) > .8 || l.some(({ p }) => p.src && Math.abs(shape(p) - shape(first)) > .02)) return null;
  const part = .72 * shape(first), ys = pins.map(([, y]) => y / 100), mid = (Math.min(...ys) + Math.max(...ys)) / 2, top = Math.max(0, Math.min(1 - part, mid - part / 2));
  return part < .85 && ys.every((y) => y >= top && y <= top + part) && Math.max(...ys) - Math.min(...ys) < part * .8 ? { top, part } : null;
}
/** The state from before, beside the one of now. */
export const isBefore = (p?: Pic): boolean => !!p?.tag && !p.now;
/** The picture a person has to judge: the one of now. */
export const front = (i: Item): number => { const l = allPics(i), k = l.findIndex((p) => p.now && p.src), any = l.findIndex((p) => p.src && !isBefore(p)); return k >= 0 ? k : Math.max(0, any); };
export const face = (i: Item): Pic | undefined => i.pics?.findLast((p) => p.now) || i.pics?.findLast((p) => p.src);
type Placed = { p: Pic; n: number };
/** The old and the new state of a picture belong together. The others follow. n: the place in the whole list. */
export function paired(list: Pic[]): { pairs: Placed[][]; rest: Placed[] } {
  const pairs = new Map<string, Placed[]>(), rest: Placed[] = [];
  list.forEach((p, n) => { if (p.pair === undefined) rest.push({ p, n }); else pairs.set(p.pair, [...(pairs.get(p.pair) || []), { p, n }]); });
  return { pairs: [...pairs.values()], rest };
}
/** What belongs to one answer of a question: "A: at the start" to A, "Now: at the start" to how it is. Then it stands in the card of that answer, and nowhere else. */
export type Shown = { p: Pic; n: number; label?: string };
export type Side = { k: string; text: string; pics: Map<string, Shown>; films: { v: Clip; where: string }[]; sounds: { s: Clip; n: number; where: string }[] };
/** where: the situations to switch between. used, films, sounds: what the answers show, so that it is not shown again above them. */
export type Sides = { list: Side[]; where: string[]; used: Set<number>; films: Set<Clip>; sounds: Set<Clip> };
const wordsOf = (t: string): string[] => t.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || [];
export function sides(i: Item): Sides | null {
  const o = i.options; if (!o) return null;
  const list: Side[] = [['Now', ''], ...Object.entries(o).map(([k, x]) => [k, x.text])].map(([k, text]) => ({ k: k!, text: text!, pics: new Map(), films: [], sounds: [] })), of = (k: string) => list.find((s) => s.k === k)!, own = (i.pics || []).length;
  const owner = (label = ''): [Side, string] | null => { const is = label.match(/^(.+), (?:now|today)$/i); if (is) return [list[0]!, is[1]!]; const m = label.match(/^(?:(now|as it is now|today)|([A-Z]))\s*(?:[:.,)]\s*(.*))?$/i), s = m && (m[1] ? list[0] : list.find((x) => x.k === m[2])); return s ? [s, (m![3] || '').trim()] : null; };
  const used = new Set<number>(), films = new Set<Clip>(), sounds = new Set<Clip>();
  allPics(i).forEach((p, n) => {
    if (n >= own) { const s = of(p.label), first = [...list[0]!.pics.keys()][0] ?? ''; if (!s.pics.size) s.pics.set(list[0]!.pics.size === 1 ? first : '', { p, n }); return; }
    const at = owner(p.label); if (!at || !p.src || isBefore(p) || at[0].pics.has(at[1])) return; // what an answer of an older question looked like is no picture of this one
    at[0].pics.set(at[1], { p, n }); used.add(n);
  });
  for (const v of i.videos || []) { const at = v.pair === undefined && owner(v.label); if (at) { at[0].films.push({ v, where: at[1] }); films.add(v); } }
  for (const [k, x] of Object.entries(o)) if (x.video && !of(k).films.some(({ v }) => v.src && v.src === x.video!.src)) of(k).films.unshift({ v: x.video, where: '' });
  (i.sounds || []).forEach((s, n) => { const at = owner(s.label); if (at) { at[0].sounds.push({ s, n, where: at[1] }); sounds.add(s); } });
  if (list.filter((s) => s.k !== 'Now' && (s.pics.size || s.films.length || s.sounds.length)).length < 2) return null;
  // "A: goblins", "B: hamsters": that is what the answer is, and no situation in which all of them can be seen
  const alone = (s: Side) => [...s.pics.keys()].filter((w) => w && !list.some((x) => x !== s && x.pics.has(w))), single = list.map((s) => [s, alone(s)] as const).filter(([, l]) => l.length);
  if (single.filter(([s]) => s.k !== 'Now').length > 1) for (const [s, [w]] of single) if (!s.pics.has('')) { const words = wordsOf(s.text), x = s.pics.get(w!)!; s.pics = new Map([...s.pics].map(([k, v]) => (k === w ? ['', { ...x, ...(s.k !== 'Now' && wordsOf(w!).every((t) => words.includes(t)) ? {} : { label: w! }) }] : [k, v]))); }
  // the same picture once more, without a letter, says nothing new
  const shown = new Set(list.flatMap((s) => [...s.pics.values()].map((x) => x.p.src))); (i.pics || []).forEach((p, n) => { if (p.src && shown.has(p.src) && !p.pins && !isBefore(p) && p.pair === undefined) used.add(n); });
  return { list: list.filter((s) => s.k !== 'Now' || s.pics.size || s.films.length || s.sounds.length), where: [...new Set(list.filter((s) => s.pics.size > 1).flatMap((s) => [...s.pics.keys()]))], used, films, sounds };
}
export const squeeze = (t: string, n = 150): string => { t = t.replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n) + '…' : t; };

/** Is this column a text of the app? The first one often only says where the text stands: it has no language, or that of the next column. */
export const isText = (s: Section, n: number): boolean => { const l = s.colLangs; return n > 0 ? !l || !!l[n] : s.cols!.length === 1 || !!(l?.[0] && l[0] !== l[1]); };
/** Many pictures that want a yes are judged small and side by side. Whatever has more to it than a picture and a few words needs its card. */
export const forTiles = (s: Section): boolean => !s.cols && !s.trees && !s.flow && (!s.refs || s.part.turn === 'new') && s.items.filter((i) => i.tick).length > 8 && s.items.every((i) => face(i)?.src && !(i.videos || i.sounds || i.options || i.html || i.links || i.colors || i.next));

// ---- family trees
export const parents = (id: string): string[] => [...new Set(items.get(id)!.from || [])];
const kids = new Map<string, string[]>();
for (const i of items.values()) for (const f of parents(i.id)) kids.set(f, [...(kids.get(f) || []), i.id]);
const children = (id: string) => kids.get(id) || [];
const kin = (id: string, way: (id: string) => string[], found: string[] = []): string[] => { for (const n of way(id)) if (!found.includes(n)) { found.push(n); kin(n, way, found); } return found; };
/** A thing with all it comes from and all that comes from it. */
export const line = (id: string): Set<string> => new Set([...kin(id, parents), id, ...kin(id, children)]);
const generations = new Map<string, number>();
export function generation(id: string): number {
  let g = generations.get(id); if (g === undefined) generations.set(id, g = parents(id).length ? 1 + Math.max(...parents(id).map(generation)) : 0); return g;
}
export const treesWith = new Map<string, Tree[]>();
for (const s of D.parts.flatMap((p) => p.sections)) if (s.layout === 'tree') {
  if (!s.trees?.length) { // without a list: everything that hangs together is one tree
    const seen = new Set<string>(); s.trees = [];
    for (const { id } of s.items) if (!seen.has(id)) {
      const all = kin(id, (n) => [...parents(n), ...children(n)], [id]); all.forEach((n) => seen.add(n)); s.trees.push({ of: all.find((n) => !parents(n).length)!, all } as Tree);
    }
  }
  s.trees.forEach((t, n) => {
    t.home = s; t.all ||= [...line(t.of)]; t.key = s.key + '|' + n; t.words = t.all.map((id) => { const i = items.get(id)!; return `${i.id} ${i.name} ${i.name2 || ''}`; }).join(' ').toLowerCase();
    for (const id of t.all) treesWith.set(id, [...(treesWith.get(id) || []), t]);
  });
}

// ---- what waits for the person, by what there is to do. Each thing is in one of these, once
const kindOf = (i: Item): Kind | '' => (i.options ? 'questions' : (i.settled || i.joined) && !i.lost ? '' : i.lost ? 'changed' : i.said ? 'done' : i.tick ? 'new' : '');
const KINDS: [Kind, string, string][] = [['questions', 'Questions', 'Only you can decide these.'], ['done', 'Done for you', 'You asked for these, and only you can say whether they are right now.'],
  ['changed', 'Changed again', 'These were fine, and something is different now. Those that nobody has explained come first.'], ['new', 'New to look at', 'You have not said anything about these yet.']];
const inOrder = [...(round ? round.sections[0]!.items : []), ...items.values()].filter((i, n, l) => l.indexOf(i) === n);
export const turns: Part[] = KINDS.flatMap(([turn, name, say]): Part[] => {
  const all = (turn === 'done' || turn === 'changed' ? inOrder : [...items.values()]).filter((i) => kindOf(i) === turn); if (!all.length) return [];
  if (turn === 'changed') all.sort((a, b) => +!!a.lost!.why - +!!b.lost!.why);
  const homes = [...new Set(all.map((i) => i.section))], only = homes.length === 1 ? homes[0]! : null, part = { id: 'turn-' + turn, name, say, group: 'Your turn', turn } as Part;
  // a long list keeps the sections it comes from. New rows and trees do so too, because they are judged in their table or tree
  const apart = turn === 'new' ? all.length > 12 || homes.some((s) => s.cols || s.trees) : turn === 'questions' && all.length > 12;
  const make = (id: string, called: string, l: Item[], of?: Section): Section => {
    const ids = new Set(l.map((i) => i.id)), rows = turn === 'new' && of?.cols ? { cols: of.cols, colLangs: of.colLangs } : {}, trees = turn === 'new' && of?.trees ? { trees: of.trees.filter((t) => t.all.some((k) => ids.has(k))), layout: 'tree' as const } : {};
    return { id, name: called, key: part.id + '/' + id, part, items: l, refs: [...ids], ...(of?.intro ? { intro: of.intro } : {}), ...(l.every((i) => i.section.layout === 'grid') ? { layout: 'grid' as const } : {}), ...rows, ...trees, ...(of ? { of } : {}) };
  };
  part.sections = apart ? homes.map((s, n) => make('s' + (n + 1), s.part.sections.length > 1 ? `${s.part.name}, ${s.name}` : s.part.name, all.filter((i) => i.section === s), s)) : [make('all', name, all, only || undefined)];
  return [part];
});
export const turnOf = new Map(turns.flatMap((p) => p.sections.flatMap((s) => s.items.map((i): [string, Section] => [i.id, s]))));
/** A part of questions only has nothing to look up. Its things are found under Questions. */
export const hidden = (p: Part): boolean => p === round || (turns.length > 0 && itemsOf(p).length > 0 && itemsOf(p).every((i) => i.options));
/** Everything there is to look up, under its headings. */
export const shelves: { name: string; parts: Part[] }[] = (() => {
  const out: { name: string; parts: Part[] }[] = [], early: Part[] = [];
  for (const p of D.parts) { if (hidden(p)) continue; if (turns.length && /^your turn$/i.test(p.group)) { early.push(p); continue; } const g = out.find((x) => x.name === p.group); if (g) g.parts.push(p); else out.push({ name: p.group, parts: [p] }); }
  if (early.length) { if (out[0]) out[0].parts.unshift(...early); else out.push({ name: 'Everything here', parts: early }); } return out;
})();
