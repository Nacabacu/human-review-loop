// Which part is open, what is shown of it, and how to get from one thing to another.
import { flushSync } from 'svelte';
import { SvelteSet } from 'svelte/reactivity';
import { isOpen, S, set, talked } from './answers.svelte.ts';
import { allPics, asks, D, inWords, items, round, treesWith, type Item, type Part, type Past, type Section, type Tree } from './model.ts';

type Filter = { see: 'all' | 'open' | 'said'; tag: string; yes?: boolean; find?: string; with?: string };
export const view = $state({
  part: null as Part | null, section: null as Section | null, turn: 0, limit: 30, here: '', menu: false,
  filter: {} as Record<string, Filter>, chosen: {} as Record<string, string>, lastTree: '',
  large: null as { id: string; n: number } | null, peek: null as { id: string; at: HTMLElement } | null, song: null as string | null,
  back: null as { name: string; id: string; part: Part | null; section: Section | null; y: number } | null,
});
/** Comments that were opened by hand and may still be empty. */
export const talking = new SvelteSet<string>();
const pos: Record<string, number> = {}, lastSection: Record<string, Section> = {}, blank = (): Filter => ({ see: 'all', tag: '' });
const byId = (id: string) => document.getElementById(id), spot = () => (view.section ? view.section.key : 'start');
// parts, sections and things never change, so they are compared by their names
export const isPart = (p: Part | null): boolean => (view.part?.id ?? null) === (p?.id ?? null);
export const isSection = (s: Section): boolean => view.section?.key === s.key;
export const filterOf = (s: Section): Filter => view.filter[s.key] || blank();

/** What a section shows: its things, or for trees its trees. */
export function shown(s: Section): { list: Item[]; yes: Item[]; fold: boolean } {
  const f = filterOf(s), yes = s.refs ? [] : s.items.filter((i) => i.yes && !talked(i)), fold = !!yes.length && !f.yes && f.see === 'all' && !f.tag;
  return { yes, fold, list: s.items.filter((i) => !(fold && yes.includes(i)) && (!f.tag || (i.tags || []).includes(f.tag)) && (f.see === 'all' || (f.see === 'open' ? isOpen(i) : talked(i)))) };
}
export function shownTrees(s: Section): Tree[] {
  const f = filterOf(s), find = f.find?.trim().toLowerCase(), test = f.see === 'open' ? isOpen : talked;
  return s.trees!.filter((t) => (!f.tag || (t.tags || []).includes(f.tag)) && (!f.with || t.all.includes(f.with)) && (!find || t.words.includes(find)) && (f.see === 'all' || t.all.some((id) => test(items.get(id)!))));
}
// The list stands still while the person works through it: a filter such as "Not looked at" is only applied again when it is pressed again
let frozen: { key: string; list: Item[]; trees: Tree[] } | null = null;
export const listNow = (): Item[] => { void view.turn; return frozen!.list; };
export const treesNow = (): Tree[] => { void view.turn; return frozen!.trees; };
const size = () => (view.section?.trees ? frozen!.trees : frozen?.list || []).length, more = (n: number) => { flushSync(() => { view.limit += n; }); };

export function open(p?: Part | null, s?: Section | null, { quiet = false, stay = false } = {}): void {
  if (!quiet) pos[spot()] = scrollY;
  const section = p ? s || lastSection[p.id] || p.sections[0]! : null; if (p) lastSection[p.id] = section!;
  flushSync(() => {
    frozen = section ? { key: section.key, list: section.trees ? [] : shown(section).list, trees: section.trees ? shownTrees(section) : [] } : null;
    Object.assign(view, { part: p || null, section, turn: view.turn + 1, limit: section?.trees ? 6 : 30, chosen: {}, menu: false, song: null, here: '', peek: null, back: null });
  });
  const y = stay ? scrollY : pos[spot()] || 0;
  while (view.limit < size() && document.body.scrollHeight < y + innerHeight) more(30);
  scrollTo(0, y); history.replaceState(null, '', '#' + spot());
}
export function filter(s: Section, change: Partial<Filter>): void {
  view.filter[s.key] = { ...filterOf(s), ...change }; pos[s.key] = 0; const at = document.activeElement?.id; open(s.part, s, { quiet: true, stay: true }); if (at) byId(at)?.focus();
}

let fading: ReturnType<typeof setTimeout> | undefined;
function mark(id: string): void { flushSync(() => { view.here = id; }); clearTimeout(fading); fading = setTimeout(() => { view.here = ''; }, 2500); }
function jump(i: Item): void {
  while (!byId('i-' + i.id) && view.limit < size()) more(30);
  const a = byId('i-' + i.id); if (!a) return;
  a.scrollIntoView({ block: a.offsetHeight > innerHeight * .7 ? 'start' : 'center' }); mark(i.id);
}
export function visit(i?: Item): void {
  if (!i) return; if (i.section.trees) return visitTree(i);
  if (!isSection(i.section) || !byId('i-' + i.id)) { view.filter[i.section.key] = { ...blank(), yes: true }; open(i.part, i.section); }
  jump(i);
}

/** Goes to another thing and remembers the place, so that one press leads back to it. */
export function follow(to: Item, from?: Element | null): void {
  const i = items.get(from?.closest<HTMLElement>('[data-i]')?.dataset.i || ''), back = { name: i?.name || view.section?.name || 'the start', id: i?.id || '', part: view.part, section: view.section, y: scrollY };
  visit(to); flushSync(() => { view.back = back; });
}
export function goBack(): void {
  const b = view.back; if (!b) return; pos[b.section ? b.section.key : 'start'] = b.y; open(b.part, b.section, { quiet: true }); if (b.id) { mark(b.id); byId('i-' + b.id)?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true }); }
}

// ---- trees
export const treeBoxes = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.tree')];
const treeOf = (box: HTMLElement): Tree => treesNow().find((t) => t.key === box.dataset.t)!;
export const treeItems = (t: Tree): Item[] => t.all.map((id) => items.get(id)!);
export function choose(t: Tree, i: Item): void { flushSync(() => { view.chosen[t.key] = i.id; view.lastTree = t.key; }); }
export function visitTree(i: Item, s = i.section): void {
  const has = () => treesNow().findIndex((t) => t.all.includes(i.id));
  if (!isSection(s) || has() < 0) { view.filter[s.key] = blank(); open(s.part, s); }
  const n = has(); if (n < 0) return; if (n >= view.limit) more(n + 1 - view.limit);
  const t = treesNow()[n]!; choose(t, i); treeBoxes()[n]?.scrollIntoView({ block: 'start' }); mark(i.id);
}
export function showTrees(i: Item): void {
  const s = treesWith.get(i.id)![0]!.home; view.filter[s.key] = { ...blank(), with: i.id }; pos[s.key] = 0; open(s.part, s); scrollTo(0, 0);
}
function nextInTrees(): boolean {
  const boxes = treeBoxes(), k = Math.max(0, boxes.findIndex((b) => b.getBoundingClientRect().bottom > 160)), openIn = (t: Tree) => treeItems(t).filter(isOpen), all = treesNow();
  let n = all.findIndex((t, x) => x >= k && openIn(t).length); if (n < 0) return false;
  if (n === k && openIn(all[k]!).length === 1 && openIn(all[k]!)[0]!.id === view.chosen[all[k]!.key]) { n = all.findIndex((t, x) => x > k && openIn(t).length); if (n < 0) return false; }
  if (n >= view.limit) more(n + 1 - view.limit);
  const t = all[n]!, list = openIn(t), at = list.findIndex((i) => i.id === view.chosen[t.key]); choose(t, list[(at + 1) % list.length]!); treeBoxes()[n]?.scrollIntoView({ block: 'start' }); return true;
}

// ---- what a code in a text stands for
export function peek(i: Item | Past, at: HTMLElement): void { view.peek = { id: i.id, at }; }
export function closePeek(): void { view.peek = null; }
/** The same for a text that is HTML already. A document of the project keeps its codes: they may count something else. */
export const codesIn = (i: Item) => (box: HTMLElement): void => {
  if (i.auto) return; const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), texts: Text[] = []; while (walk.nextNode()) texts.push(walk.currentNode as Text);
  for (const t of texts) {
    if (t.parentElement!.closest('a,code,pre,button')) continue; const w = inWords(t.data, i.id); if (w.length < 2) continue;
    t.replaceWith(...w.map((x) => {
      if (typeof x === 'string') return x; const k = document.createElement('button'); k.type = 'button'; k.className = 'ref'; k.setAttribute('aria-haspopup', 'dialog'); k.textContent = x.i.name; k.onclick = () => peek(x.i, k); return k;
    }));
  }
};

// ---- one picture large
export function large(i: Item, n: number): void { flushSync(() => { view.large = { id: i.id, n }; }); }
export function closeLarge(): void {
  const i = view.large && items.get(view.large.id); if (i) set('pins ' + i.id, (S.v['pins ' + i.id] || []).filter((p: { t: string }) => p.t.trim())); view.large = null;
}
/** To the next or the last thing that has pictures. */
export function step(d: 1 | -1): void {
  const at = view.large; if (!at || !view.section) return; const go = (i: Item) => large(i, Math.min(at.n, allPics(i).length - 1));
  if (view.section.trees) {
    const withPics = (t: Tree) => treeItems(t).filter((i) => allPics(i).length), all = treesNow(); let n = Math.max(0, all.findIndex((t) => t.key === view.lastTree)), list = withPics(all[n]!), k = list.findIndex((i) => i.id === at.id) + d;
    if (!list[k]) { n += d; if (!all[n]) return; if (n >= view.limit) more(6); list = withPics(all[n]!); k = d > 0 ? 0 : list.length - 1; if (!list[k]) return; }
    choose(all[n]!, list[k]!); treeBoxes()[n]?.scrollIntoView({ block: 'start' }); return go(list[k]!);
  }
  const list = listNow().filter((i) => allPics(i).length), i = list[list.findIndex((x) => x.id === at.id) + d]; if (!i) return;
  while (!byId('i-' + i.id) && view.limit < size()) more(30); go(i); byId('i-' + i.id)?.scrollIntoView({ block: 'center' });
}

/** To the next thing that waits for an answer: first what stands in the first part, in its order. */
export function next(): void {
  if (view.section?.trees && nextInTrees()) return;
  const all = [...items.values()], seen = [...document.querySelectorAll<HTMLElement>('#main [data-i]')], from = seen.find((a) => a.getBoundingClientRect().top > 100)?.dataset.i, here = view.here && byId('i-' + view.here) ? view.here : '';
  const place = (list: Item[], id?: string) => list.findIndex((i) => i.id === id), k = from ? place(all, from) : view.section ? place(all, view.section.items.at(-1)!.id) + 1 : 0, after = here ? Math.max(k, place(all, here) + 1) : k;
  const mine = round ? round.sections[0]!.items : [], now = Math.max(0, place(mine, here || from)), first = round && isPart(round) ? [...mine.slice(now + (here ? 1 : 0)), ...mine].find(isOpen) : mine.find(isOpen);
  if (!first) return visit([...all.slice(after), ...all.slice(0, after)].find(isOpen));
  if (!isPart(round)) open(round); jump(first);
}
export function route(): void {
  const h = decodeURIComponent(location.hash.slice(1)), i = items.get(h); if (i) return visit(i);
  const [p, s] = h.split('/'), part = D.parts.find((x) => x.id === p); open(part, part?.sections.find((x) => x.id === s), { quiet: true });
}
export const canAsk = (s: Section): boolean => s.items.some(asks);
