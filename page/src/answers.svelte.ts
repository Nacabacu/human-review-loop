// Everything the person touched, and the text that is made of it.
//   "pick ID" = "A|print"   "ok ID" = print   "say ID" = comment   "about ID" = [topics]   "pins ID" = [{p: picture, x, y, t}]   "why ID" = [reasons]   "spot ID" = {p, x, y}   "fix ID" = {column: the text as it should be}   "of ID" = print   "any" = text
// A print is a fingerprint of the item. When the item changes, its print changes: the old answer or tick no longer counts, and a comment ("of" is the print it was written for) is shown as old.
import { allPics, asks, D, items, itemsOf, live, squeeze, type Item, type Part } from './model.ts';

export type Pin = { p: string; x: number; y: number; t: string };
/** One tap says it too, for whoever does not like to write. */
const AGAIN = ['Not fixed', 'Worse than before', 'Go back to the old one', 'Too small', 'Hard to understand'], FIRST = ['Too small', 'Hard to understand', 'Looks wrong'], WRONG = 'Not right';
export const reasonsFor = (i: Item): string[] => { const l = i.said?.at(-1)?.did ? AGAIN : [...FIRST, 'Go back to the old one']; return i.lost || i.said?.at(-1)?.was || i.pics?.some((p) => p.tag && !p.now) || i.videos?.some((v) => v.tag && !v.now) ? l : l.filter((w) => !w.startsWith('Go back')); };
const KINDS = ['say ', 'about ', 'pins ', 'why ', 'spot ', 'fix '];
type Values = Record<string, any>;
type Saved = { v: Values; copied: string; past: Values[]; at: number; sent: { code: string; v: Values; heard: boolean; pasted?: boolean; was?: Values } | null; undo?: '' | 'cleared' | 'pasted' };

const KEY = 'human-review:' + D.id, plain = <T>(x: T): T => JSON.parse(JSON.stringify(x));
function read(): Saved {
  let s: Saved = { v: {}, copied: '', past: [], at: 0, sent: null };
  try { s = { ...s, ...JSON.parse(localStorage.getItem(KEY)!) }; } catch { /* nothing saved yet, or this browser does not save */ }
  const draft = live?.draft as Saved | null | undefined; return draft?.v && (draft.at || 0) >= s.at ? { ...s, ...draft } : s;
}
export const S: Saved = $state(read());
/** newer: the round that is ready, when the page was built again. */
export const status = $state({ kept: true, connected: true, newer: 0 });

let later: ReturnType<typeof setTimeout> | undefined;
export function keep(): void {
  S.at = Date.now(); const text = JSON.stringify(S);
  try { localStorage.setItem(KEY, text); status.kept = true; } catch { status.kept = false; }
  if (!live) return; // the project keeps the draft too, so another browser goes on where this one stopped
  clearTimeout(later); later = setTimeout(() => { fetch('/-/draft', { method: 'POST', body: text }).then((r) => { status.connected = r.ok; status.kept ||= r.ok; }, () => { status.connected = false; }); }, 250);
}
export function set(key: string, value?: unknown): void {
  if (!value || (Array.isArray(value) && !value.length)) delete S.v[key]; else S.v[key] = value;
  const [, kind, id] = key.match(/^(say|about|pins|why|spot|fix) (.*)/) || [];
  if (kind) { if (KINDS.some((k) => S.v[k + id])) S.v['of ' + id] = items.get(id!)?.print; else delete S.v['of ' + id]; }
  keep();
}
export function dropOld(): void {
  for (const i of items.values()) {
    const a: string | undefined = S.v['pick ' + i.id], ok = S.v['ok ' + i.id];
    if (a && (a.slice(a.indexOf('|') + 1) !== i.print || !i.options?.[a.split('|')[0]!])) delete S.v['pick ' + i.id];
    if (ok && (ok !== i.print || !i.tick)) delete S.v['ok ' + i.id];
  }
}
dropOld();

export const picked = (i: Item): string => (S.v['pick ' + i.id] || '').split('|')[0];
export const ticked = (i: Item): boolean => !!S.v['ok ' + i.id];
export const said = (i: Item): string => (S.v['say ' + i.id] || '').trim();
export const topics = (i: Item): string[] => S.v['about ' + i.id] || [];
export const reasons = (i: Item): string[] => S.v['why ' + i.id] || [];
export const fixes = (i: Item): [number, string][] => Object.entries((S.v['fix ' + i.id] || {}) as Record<string, string>).map(([n, t]) => [+n, t]);
export const fixed = (i: Item, n: number): string | undefined => S.v['fix ' + i.id]?.[n];
/** The text as it should be. The same text again is no correction. */
export function fix(i: Item, n: number, t: string): void { const now = { ...(S.v['fix ' + i.id] || {}) }; if (!t.trim() || t === String(i.cells![n] ?? '')) delete now[n]; else now[n] = t; set('fix ' + i.id, Object.keys(now).length ? now : null); }
const whys = (l: string[], more: unknown) => (more || l.length > 1 ? l.filter((x) => x !== WRONG) : l);
/** One tap says that something is wrong. Words and reasons may follow. */
export function wrong(i: Item): void { delete S.v['ok ' + i.id]; if (!talked(i)) set('why ' + i.id, [i.said?.at(-1)?.did ? AGAIN[0] : WRONG]); else keep(); }
export const onlyWrong = (i: Item): boolean => talked(i) && !said(i) && !topics(i).length && !pins(i).length && !spot(i) && !fixes(i).length && reasons(i).join() === WRONG;
export const spot = (i: Item): Omit<Pin, 't'> | undefined => S.v['spot ' + i.id];
export const allPins = (i: Item): Pin[] => S.v['pins ' + i.id] || [];
export const pins = (i: Item): Pin[] => allPins(i).filter((p) => p.t.trim());
export const talked = (i: Item): boolean => !!(said(i) || topics(i).length || pins(i).length || reasons(i).length || spot(i) || fixes(i).length);
export const fine = (i: Item): boolean => !!(picked(i) || ticked(i));
export const isOld = (i: Item): boolean => talked(i) && !!S.v['of ' + i.id] && S.v['of ' + i.id] !== i.print;
const colOf = (i: Item, n: number) => i.section.cols?.[n] || 'Text';
/** What is said about a thing, in the person's own order. */
function inShort(i: Item, v: Values): string {
  const pick = (v['pick ' + i.id] || '').split('|')[0], pin = (v['pins ' + i.id] || []).map((p: Pin) => p.t.trim()).filter(Boolean), fix = Object.entries((v['fix ' + i.id] || {}) as Values).map(([n, t]) => `${colOf(i, +n)}: ${t}`), say = v['say ' + i.id]?.trim();
  return [pick && `${pick}. ${i.options?.[pick]?.text ?? ''}`, v['ok ' + i.id] && 'Looks good', whys(v['why ' + i.id] || [], say || pin.length || fix.length).join(', '), say, (v['about ' + i.id] || []).join(', '), ...pin, ...fix, v['spot ' + i.id] && !say && !v['why ' + i.id] && 'A place on the picture'].filter(Boolean).join('\n');
}
/** What was sent about a thing and is not on the page yet as "You said". */
export const sent = (i: Item): string => (S.sent?.code === D.code ? inShort(i, S.sent.v) : '');
/** All that the person has answered and not given yet, to be read again before it is sent. */
export const mine = (): { i: Item; t: string }[] => [...items.values()].filter((i) => fine(i) || talked(i)).map((i) => ({ i, t: inShort(i, S.v) }));
export function takeAway(i: Item): void { delete S.v['pick ' + i.id]; delete S.v['ok ' + i.id]; forget(i); }
export const isOpen = (i: Item): boolean => asks(i) && !fine(i) && (!talked(i) || isOld(i)) && !sent(i);
export const left = (p: Part): number => itemsOf(p).filter(isOpen).length;
export function forget(i: Item): void { for (const k of [...KINDS, 'of ']) delete S.v[k + i.id]; keep(); }

// ---- the text for the chat
const indent = (t: string) => t.trim().replace(/\n/g, '\n     ');
const place = (i: Item) => i.part.name + (i.part.sections.length > 1 ? ', ' + i.section.name : '') + ': ' + (i.cells ? squeeze(i.cells.join(' / ')) : i.name + (i.name2 ? ' / ' + i.name2 : ''));
export function answer(): { n: number; text: string } {
  const L: string[] = [], all = [...items.values()], picks = all.filter(picked), says = all.filter((i) => talked(i) && !picked(i) && !isOld(i)), late = all.filter((i) => isOld(i) && !picked(i)), good = all.filter((i) => ticked(i) && !says.includes(i));
  const at = (i: Item, p: Omit<Pin, 't'>, t: string) => `   → At ${p.x}% from the left, ${p.y}% from the top${allPics(i).length > 1 ? ` of "${p.p}"` : ''}: ${indent(t)}`, own = (i: Item) => [whys(reasons(i), said(i) || pins(i).length || fixes(i).length).join(', ').replace(/.$/, '$&.'), said(i)].filter(Boolean).join(' ');
  const words = (i: Item, mark: string) => [topics(i).length && '   About: ' + topics(i).join(', '), spot(i) ? at(i, spot(i)!, own(i) || 'Look here') : own(i) && `   ${mark} ${indent(own(i))}`,
    ...pins(i).map((p) => at(i, p, p.t)), ...fixes(i).map(([n, t]) => `   → ${colOf(i, n)}: "${indent(String(i.cells![n] ?? ''))}" → "${indent(t)}"`), !own(i) && !spot(i) && !pins(i).length && !fixes(i).length && topics(i).length && '   → (no words: look at it again)'].filter(Boolean) as string[];
  if (picks.length) L.push('Decided:', ...picks.flatMap((i) => [`- ${i.id} → ${picked(i)}: ${squeeze(i.options![picked(i)]!.text)} (${i.name})`, ...words(i, 'My comment:')]), '');
  if (says.length) L.push('Please change:', ...says.flatMap((i, n) => [`${n + 1}. [${i.id}] ${place(i)}${i.said ? ` (still not right, asked in round ${i.said.at(-1)!.round})` : ''}${ticked(i) ? ' (good apart from this)' : ''}`, ...words(i, '→')]), '');
  if (late.length) L.push('Written before the last change, so maybe done already:', ...late.flatMap((i) => [`- [${i.id}] ${place(i)}`, ...words(i, '→')]), '');
  const any = (S.v.any || '').trim(); if (any) L.push('Anything else:', '   ' + any.replace(/\n/g, '\n   '), '');
  for (const p of D.parts) { const l = good.filter((i) => i.part === p); if (l.length) L.push(`Looks good, ${p.name} (${l.length} of ${itemsOf(p).filter((i) => i.tick).length}): ${l.map((i) => i.id).join(' ')}`, ''); }
  const gone = Object.keys(S.v).filter((k) => /^(say|pins|why|fix) /.test(k) && !items.has(k.slice(k.indexOf(' ') + 1))).flatMap((k) => (k.startsWith('fix ') ? Object.values(S.v[k]) : [S.v[k]].flat()).map((x: any) => [k.slice(k.indexOf(' ') + 1), x.t ?? x] as [string, string])).filter(([, t]) => t.trim());
  if (gone.length) L.push('About things that are no longer on the page:', ...gone.map(([id, t]) => `- [${id}] → ${indent(t)}`), '');
  const n = new Set([...picks, ...says, ...late, ...good]).size + (any ? 1 : 0) + gone.length;
  if (n) { const wait = all.filter(isOpen); if (wait.length) L.push('Not answered yet, so not a yes: ' + (wait.length > 30 ? wait.length + ' things' : wait.map((i) => i.id).join(' ')), ''); }
  return { n, text: n ? `${D.project}: my review\n(round ${D.round}, page ${D.code} of ${D.made})\n\n${L.join('\n').trim()}\n` : '' };
}
const flat = () => JSON.stringify(S.v);
export const isCopied = (): boolean => S.copied === flat();
export function copied(): void { S.copied = flat(); keep(); }
export function clear(undo: Saved['undo'] = 'cleared'): void { S.past = [...S.past, plain(S.v)].slice(-20); S.v = {}; S.copied = ''; S.undo = undo; keep(); }
/** What was sent can't be brought back: it would be sent twice. */
export const canUndo = (): boolean => !!S.past.length && (S.undo === undefined ? !S.sent : !!S.undo);
export function back(): void { const p = canUndo() && S.past.pop(); if (!p) return; if (S.undo === 'pasted' && S.sent) S.sent = Object.keys(S.sent.was || {}).length ? { ...S.sent, v: S.sent.was!, was: undefined, pasted: false } : null; S.undo = ''; S.v = { ...p, ...S.v }; dropOld(); keep(); }
const before = (): Values => (S.sent?.code === D.code ? plain(S.sent.v) : {});
/** The person has put the copied text into the chat. From now on it counts as given, the same as after Send. */
export function pasted(): void { const v = plain(S.v), was = before(); clear('pasted'); S.sent = { code: D.code, v: { ...was, ...v }, heard: true, pasted: true, was }; keep(); }

/** Gives everything to the agent. False when it could not be saved: then Copy all still works. */
export async function send(): Promise<boolean> {
  const { text } = answer(), v = plain(S.v);
  try {
    const r = await fetch('/-/send', { method: 'POST', body: text }); if (!r.ok) throw new Error(); const { heard } = await r.json() as { heard: boolean };
    const was = before(); clear(''); S.sent = { code: D.code, v: { ...was, ...v }, heard }; status.connected = true; keep(); return true;
  } catch { status.connected = false; return false; }
}
