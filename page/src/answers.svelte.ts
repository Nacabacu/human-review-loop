// Everything the person touched, and the text that is made of it.
//   "pick ID" = "A|print"   "ok ID" = print   "say ID" = comment   "about ID" = [topics]   "pins ID" = [{p: picture, x, y, t}]   "why ID" = [reasons]   "spot ID" = {p, x, y}, both for "Still not right"   "of ID" = print   "any" = text
// A print is a fingerprint of the item. When the item changes, its print changes: the old answer or tick no longer counts, and a comment ("of" is the print it was written for) is shown as old.
import { allPics, asks, D, items, itemsOf, live, squeeze, type Item, type Part } from './model.ts';

export type Pin = { p: string; x: number; y: number; t: string };
/** One tap says it too, for whoever does not like to write. */
export const REASONS = ['Not fixed', 'Worse than before', 'Go back to the old one', 'Too small', 'Hard to understand'];
const KINDS = ['say ', 'about ', 'pins ', 'why ', 'spot '];
type Values = Record<string, any>;
type Saved = { v: Values; copied: string; past: Values[]; at: number; sent: { code: string; v: Values; heard: boolean } | null };

const KEY = 'human-review:' + D.id, plain = <T>(x: T): T => JSON.parse(JSON.stringify(x));
function read(): Saved {
  let s: Saved = { v: {}, copied: '', past: [], at: 0, sent: null };
  try { s = { ...s, ...JSON.parse(localStorage.getItem(KEY)!) }; } catch { /* nothing saved yet, or this browser does not save */ }
  const draft = live?.draft as Saved | null | undefined; return draft?.v && (draft.at || 0) >= s.at ? { ...s, ...draft } : s;
}
export const S: Saved = $state(read());
export const status = $state({ kept: true, connected: true, newer: false });

let later: ReturnType<typeof setTimeout> | undefined;
export function keep(): void {
  S.at = Date.now(); const text = JSON.stringify(S);
  try { localStorage.setItem(KEY, text); status.kept = true; } catch { status.kept = false; }
  if (!live) return; // the project keeps the draft too, so another browser goes on where this one stopped
  clearTimeout(later); later = setTimeout(() => { fetch('/-/draft', { method: 'POST', body: text }).then((r) => { status.connected = r.ok; status.kept ||= r.ok; }, () => { status.connected = false; }); }, 250);
}
export function set(key: string, value?: unknown): void {
  if (!value || (Array.isArray(value) && !value.length)) delete S.v[key]; else S.v[key] = value;
  const [, kind, id] = key.match(/^(say|about|pins|why|spot) (.*)/) || [];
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
export const spot = (i: Item): Omit<Pin, 't'> | undefined => S.v['spot ' + i.id];
export const allPins = (i: Item): Pin[] => S.v['pins ' + i.id] || [];
export const pins = (i: Item): Pin[] => allPins(i).filter((p) => p.t.trim());
export const talked = (i: Item): boolean => !!(said(i) || topics(i).length || pins(i).length || reasons(i).length || spot(i));
export const fine = (i: Item): boolean => !!(picked(i) || ticked(i));
export const isOld = (i: Item): boolean => talked(i) && !!S.v['of ' + i.id] && S.v['of ' + i.id] !== i.print;
/** What was sent about a thing and is not on the page yet as "You said". */
export function sent(i: Item): string {
  const v = S.sent?.code === D.code ? S.sent.v : null; if (!v) return ''; const pick = (v['pick ' + i.id] || '').split('|')[0];
  return [pick && `${pick}. ${i.options?.[pick]?.text ?? ''}`, v['ok ' + i.id] && 'Looks good', v['say ' + i.id]?.trim(), (v['why ' + i.id] || []).join(', '), (v['about ' + i.id] || []).join(', '), ...(v['pins ' + i.id] || []).map((p: Pin) => p.t)].filter(Boolean).join('\n');
}
export const isOpen = (i: Item): boolean => asks(i) && !fine(i) && (!talked(i) || isOld(i)) && !sent(i);
export const left = (p: Part): number => itemsOf(p).filter(isOpen).length;
export function forget(i: Item): void { for (const k of [...KINDS, 'of ']) delete S.v[k + i.id]; keep(); }

// ---- the text for the chat
const indent = (t: string) => t.trim().replace(/\n/g, '\n     ');
const place = (i: Item) => i.part.name + (i.part.sections.length > 1 ? ', ' + i.section.name : '') + ': ' + (i.cells ? squeeze(i.cells.join(' / ')) : i.name + (i.name2 ? ' / ' + i.name2 : ''));
export function answer(): { n: number; text: string } {
  const L: string[] = [], all = [...items.values()], picks = all.filter(picked), says = all.filter((i) => talked(i) && !picked(i) && !isOld(i)), late = all.filter((i) => isOld(i) && !picked(i)), good = all.filter((i) => ticked(i) && !says.includes(i));
  const at = (i: Item, p: Omit<Pin, 't'>, t: string) => `   → At ${p.x}% from the left, ${p.y}% from the top${allPics(i).length > 1 ? ` of "${p.p}"` : ''}: ${indent(t)}`, own = (i: Item) => [reasons(i).length && reasons(i).join(', ') + '.', said(i)].filter(Boolean).join(' ');
  const words = (i: Item, mark: string) => [topics(i).length && '   About: ' + topics(i).join(', '), spot(i) ? at(i, spot(i)!, own(i) || 'Look here') : own(i) && `   ${mark} ${indent(own(i))}`,
    ...pins(i).map((p) => at(i, p, p.t)), !own(i) && !spot(i) && !pins(i).length && topics(i).length && '   → (no words: look at it again)'].filter(Boolean) as string[];
  if (picks.length) L.push('Decided:', ...picks.flatMap((i) => [`- ${i.id} → ${picked(i)}: ${squeeze(i.options![picked(i)]!.text)} (${i.name})`, ...words(i, 'My comment:')]), '');
  if (says.length) L.push('Please change:', ...says.flatMap((i, n) => [`${n + 1}. [${i.id}] ${place(i)}${i.said ? ` (still not right, asked in round ${i.said.at(-1)!.round})` : ''}${ticked(i) ? ' (good apart from this)' : ''}`, ...words(i, '→')]), '');
  if (late.length) L.push('Written before the last change, so maybe done already:', ...late.flatMap((i) => [`- [${i.id}] ${place(i)}`, ...words(i, '→')]), '');
  const any = (S.v.any || '').trim(); if (any) L.push('Anything else:', '   ' + any.replace(/\n/g, '\n   '), '');
  for (const p of D.parts) { const l = good.filter((i) => i.part === p); if (l.length) L.push(`Looks good, ${p.name} (${l.length} of ${itemsOf(p).filter((i) => i.tick).length}): ${l.map((i) => i.id).join(' ')}`, ''); }
  const gone = Object.keys(S.v).filter((k) => /^(say|pins|why) /.test(k) && !items.has(k.slice(k.indexOf(' ') + 1))).flatMap((k) => [S.v[k]].flat().map((x) => [k.slice(k.indexOf(' ') + 1), x.t ?? x] as [string, string])).filter(([, t]) => t.trim());
  if (gone.length) L.push('About things that are no longer on the page:', ...gone.map(([id, t]) => `- [${id}] → ${indent(t)}`), '');
  const n = new Set([...picks, ...says, ...late, ...good]).size + (any ? 1 : 0) + gone.length;
  if (n) { const wait = all.filter(isOpen); if (wait.length) L.push('Not answered yet, so not a yes: ' + (wait.length > 30 ? wait.length + ' things' : wait.map((i) => i.id).join(' ')), ''); }
  return { n, text: n ? `${D.project}: my review\n(round ${D.round}, page ${D.code} of ${D.made})\n\n${L.join('\n').trim()}\n` : '' };
}
const flat = () => JSON.stringify(S.v);
export const isCopied = (): boolean => S.copied === flat();
export function copied(): void { S.copied = flat(); keep(); }
export function clear(): void { S.past = [...S.past, plain(S.v)].slice(-20); S.v = {}; S.copied = ''; keep(); }
export function back(): void { const p = S.past.pop(); if (!p) return; S.v = { ...p, ...S.v }; dropOld(); keep(); }

/** Gives everything to the agent. False when it could not be saved: then Copy all still works. */
export async function send(): Promise<boolean> {
  const { text } = answer(), v = plain(S.v);
  try {
    const r = await fetch('/-/send', { method: 'POST', body: text }); if (!r.ok) throw new Error(); const { heard } = await r.json() as { heard: boolean };
    const before = S.sent?.code === D.code ? plain(S.sent.v) : {}; clear(); S.sent = { code: D.code, v: { ...before, ...v }, heard }; status.connected = true; keep(); return true;
  } catch { status.connected = false; return false; }
}
