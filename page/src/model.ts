// What is on the page. The builder puts it in #data, and the pictures, sounds and films in #media.
import type { Clip, Item as Built, PageData, Part as BuiltPart, Past, Pic, Section as BuiltSection, Tree as BuiltTree } from '../../skills/human-review-loop/scripts/types.ts';

export type Tree = BuiltTree & { home: Section; all: string[]; key: string; words: string };
export type Section = Omit<BuiltSection, 'items' | 'trees'> & { key: string; items: Item[]; trees?: Tree[]; part: Part };
export type Part = Omit<BuiltPart, 'sections'> & { sections: Section[] };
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

export const groups = [...new Set(D.parts.map((p) => p.group))];
export const itemsOf = (p: Part): Item[] => p.sections.flatMap((s) => s.items);
export const asks = (i: Item): boolean => !!(i.options || i.tick);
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
  for (const m of text.matchAll(/(?<![\p{L}\p{N}_/#.@-])[A-Za-z0-9][\p{L}\p{N}_.\-+~]*/gu)) {
    const code = m[0].replace(/[.\-+~]+$/, ''), i = code !== of && isCode(code) ? named(code) : undefined; if (!i || i.id === of) continue;
    out.push(text.slice(done, m.index), { code, i }); done = m.index + code.length;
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
export const face = (i: Item): Pic | undefined => i.pics?.findLast((p) => p.now) || i.pics?.findLast((p) => p.src);
type Placed = { p: Pic; n: number };
/** The old and the new state of a picture belong together. The others follow. n: the place in the whole list. */
export function paired(list: Pic[]): { pairs: Placed[][]; rest: Placed[] } {
  const pairs = new Map<string, Placed[]>(), rest: Placed[] = [];
  list.forEach((p, n) => { if (p.pair === undefined) rest.push({ p, n }); else pairs.set(p.pair, [...(pairs.get(p.pair) || []), { p, n }]); });
  return { pairs: [...pairs.values()], rest };
}
export const squeeze = (t: string, n = 150): string => { t = t.replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n) + '…' : t; };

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
