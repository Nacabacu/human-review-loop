// Reads the content file, checks it, and turns it into the parts of the page. The format is in references/format.md.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { load, readContent, readText, save, sha } from './common.ts';
import { beside } from './beside.ts';
import { chapters, markdown } from './markdown.ts';
import { Media } from './media.ts';
import { charts } from './mermaid.ts';
import { SUBJECTS } from './missing.ts';
import { isPng } from './png.ts';
import type { Clip, Item, Option, Part, Past, Pic, Section, Tree } from './types.ts';

const words = (t: string) => new Set(t.split(' '));
/** Words of things that only a film can show. */
const MOTION = /\b(animat\w*|transitions?|motion|wobbl\w*|bounc\w*|slid(es?|ing)|shak(es?|ing)|fad(es?|ing)|easing|parallax)\b/i;
/** Two films called "Before" and "After" belong together. With more than two, "pair" says which. */
function beforeAndAfter(l: Clip[]): void {
  const old = (c: Clip) => /^(before|old|today)$/i.test(c.label || ''), now = (c: Clip) => /^(after|new)$/i.test(c.label || ''), was = (c: Clip) => old(c) || /^now$/i.test(c.label || '');
  if (l.length === 2 && l.every((c) => c.pair === undefined) && ((was(l[0]!) && now(l[1]!)) || (old(l[0]!) && /^now$/i.test(l[1]!.label || '')))) for (const c of l) c.pair = '';
}
/** Pictures called "Before: Cart" and "After: Cart", or only "Before" and "After", belong together too. Whoever wrote "pair" has said it already. */
function pairPictures(l: Pic[], own: any[]): void {
  l.forEach((p, n) => { const o = own[n]; if (o && typeof o === 'object' && o.pair !== undefined) Object.assign(p, { pair: String(o.pair), tag: o.tag || p.label, ...(o.now ? { now: 1 } : {}) }); });
  const parts = (p: Pic) => p.label.match(/^(before|after)(?:\s*:\s*(.+))?$/i), all = l.filter((p) => p.pair === undefined && parts(p)), of = (p: Pic) => parts(p)![2] || '', is = (p: Pic) => parts(p)![1]!.toLowerCase();
  for (const a of all.filter((p) => is(p) === 'after')) { const b = all.find((p) => is(p) === 'before' && of(p) === of(a)); if (b) { Object.assign(b, { pair: of(a), tag: 'Before' }); Object.assign(a, { pair: of(a), tag: 'After', now: 1 }); } }
}
const isBox = (b: unknown) => Array.isArray(b) && b.length === 4 && b.every((x) => typeof x === 'number' && x >= 0 && x <= 100);
const ITEM_KEYS = words('id name name2 text text2 md html tag tags pics videos sounds facts colors links options advice why tick about cells head at kind next print auto from');
const SECTION_KEYS = words('id name intro items cols colLangs layout flow file seen drawn maxSide gens trees');
const PART_KEYS = words('id name group say sections items cols colLangs layout flow file seen intro maxSide gens trees holds');
const TOP_KEYS = words('project id title intro lang lang2 theme parts maxSide quality leftOut past');
export const ID = '[A-Za-z0-9][\\p{L}\\p{N}_.\\-+~]*';
const isId = new RegExp(`^${ID}$`, 'u'), COLOR = /^#[0-9a-fA-F]{6}$/;
const isFile = (f: string) => existsSync(f) && statSync(f).isFile();
const without = (o: Record<string, any>, ...keys: string[]) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));
const blank = (v: unknown) => v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length);

export class Content {
  errors: string[] = [];
  warnings: string[] = [];
  parts: Part[] = [];
  media: Media;
  /** Texts in tables with "seen": how many stand under a picture of their screen, and how many there are. */
  placed: [number, number] = [0, 0];
  /** Questions and changes that speak of motion, and have no film. */
  still: string[] = [];
  /** What texts name by its code and is not on the page. */
  past: (Past & { plain?: boolean })[] = [];
  raw: any; base: string;

  constructor(raw: any, base: string) {
    this.raw = raw; this.base = base;
    this.media = new Media(base, raw.maxSide ?? 1600, raw.quality ?? 60, this.errors); this.#read();
  }

  #unknown(d: object, allowed: Set<string>, where: string) {
    for (const k of Object.keys(d)) if (!allowed.has(k) && !k.startsWith('_')) this.errors.push(`${where}: "${k}" is not a field of the format`);
  }

  #pic(p: any, where: string, label = '', side = 0): Pic | null {
    if (p === null) return { label, src: null };
    if (typeof p === 'string') p = { src: p };
    if (!('src' in p)) { this.errors.push(`${where}: a picture needs "src" (a path, or null when there is none)`); return null; }
    const out: Pic = { label: p.label ?? label, src: p.src ? this.media.add(p.src, where, !!p.pixel, side) : null };
    if (p.pixel) out.pixel = 1;
    if (p.back) { if (!COLOR.test(p.back)) this.errors.push(`${where}: "back" is a color like #efe6d2`); out.back = p.back; }
    return out;
  }

  /** Two pictures of different widths can't lie on each other. A page that became longer is fine. */
  #sizes(l: Pic[], where: string): void {
    const size = (p: Pic) => { const raw = this.media.jobs.get(p.src!)?.raw; return raw && isPng(raw) ? [raw.readUInt32BE(16), raw.readUInt32BE(20)] : null; };
    for (const p of l.filter((x) => x.now && x.src)) { const old = l.find((x) => x.pair === p.pair && !x.now && x.src), a = old && size(old), b = size(p); if (a && b && Math.abs(a[0]! - b[0]!) > a[0]! / 100) this.warnings.push(`${where}: "${old.label}" is ${a.join(' by ')}, "${p.label}" is ${b.join(' by ')}. Take both in the same window, so that only the change differs`); }
  }

  #item(i: any, s: any, seen: Set<string>): Item | null {
    const where = `${s.name} / ${i.id || i.name || '?'}`, { errors, warnings, media } = this; this.#unknown(i, ITEM_KEYS, where);
    if (!isId.test(String(i.id ?? ''))) { errors.push(`${where}: "id" is missing, or has characters other than letters, digits and . _ - + ~`); return null; }
    if (seen.has(i.id)) errors.push(`${where}: the id ${i.id} is used twice`);
    seen.add(i.id);
    const o: any = Object.fromEntries(Object.entries(i).filter(([k, v]) => !['md', 'pics', 'videos', 'sounds', 'options', 'print'].includes(k) && !k.startsWith('_') && !blank(v)));
    if (s.cols?.length) {
      const n = (i.cells || []).length; if (n !== s.cols.length) errors.push(`${where}: ${n} cells for ${s.cols.length} columns`);
      o.name ??= String(i.cells?.[0] ?? '?'); if (i.at) { o.at = Array.isArray(i.at[0]) ? i.at : [i.at]; if (!o.at.every(isBox)) errors.push(`${where}: "at" is where the text stands on the picture, in percent: [left, top, width, height]`); }
    } else if (!i.name) errors.push(`${where}: "name" is missing`);
    if (i.md) o.html = markdown(i.md);
    if (i.pics?.length) {
      const pics: Pic[] = i.pics.map((p: any) => this.#pic(p, where, '', s.maxSide || 0)).filter(Boolean), names = new Set(pics.map((p) => p.label)); o.pics = i.at ? pics.map((p) => ({ ...p, screen: 1 })) : pics;
      if (names.size < pics.length) errors.push(`${where}: give every picture its own label, so that a comment says which one it is about`);
      if (!pics.some((p) => p.src)) warnings.push(`${where}: none of its pictures exists`);
    }
    const clip = (v: any): Clip => { const c = typeof v === 'string' ? { src: v } : v; if (c.src === null) { if (!c.why) errors.push(`${where}: a film with "src": null needs "why" there is none`); return c; } const webm = String(c.src).replace(/\.mp4$/, '.webm'), src = !isFile(join(this.base, c.src)) && isFile(join(this.base, webm)) ? webm : c.src; return { ...c, src: media.add(src, where) }; };
    for (const kind of ['videos', 'sounds'] as const) if (i[kind]?.length) o[kind] = i[kind].map(clip);
    if (o.videos) beforeAndAfter(o.videos);
    for (const c of i.colors || []) if (!(Array.isArray(c) && c.length === 2 && /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(String(c[1])))) errors.push(`${where}: "colors" is a list like [["Sea", "#2b7fa3"]], not ${JSON.stringify(c)}`);
    if (i.options && Object.keys(i.options).length) {
      const options: Record<string, Option> = o.options = {};
      for (const [k, v] of Object.entries<any>(i.options)) {
        if (!/^[A-Z]$/.test(k)) errors.push(`${where}: name the options A, B, C, not ${k}`);
        const pic = typeof v === 'object' && v.pic ? this.#pic(v.pic, where, k) : null; options[k] = { text: typeof v === 'string' ? v : v.text ?? '', ...(pic ? { pic } : {}), ...(typeof v === 'object' && v.video ? { video: clip(v.video) } : {}) };
      }
      if (Object.keys(options).length < 2) errors.push(`${where}: a question needs at least two options`);
      if (i.advice && !options[i.advice]) errors.push(`${where}: the advice ${i.advice} is not one of the options`);
      // "Hamsters on the phone" beside "C: hamsters": it shows answer C, and nobody can tell from its label
      const terms = (t: string) => new Set((String(t).toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || []).filter((w) => w.length > 3)), all: { label?: string; pair?: string }[] = [...(o.pics || []), ...(o.videos || []), ...(o.sounds || [])], own = (l = '') => l.match(/^([A-Z]|now|as it is now|today)\s*(?:[:.,)]|$)/i)?.[1];
      const about = Object.entries(options).map(([k, x]) => [k, terms([x.text, ...all.filter((x) => own(x.label) === k).map((x) => x.label)].join(' '))] as const), hits = all.flatMap(({ label = '', pair }) => { if (own(label) || pair !== undefined) return []; const l = about.filter(([, w]) => [...terms(label)].some((t) => w.has(t) && about.filter(([, v]) => v.has(t)).length === 1)); return l.length === 1 ? [[label, l[0]![0]] as const] : []; });
      if (new Set(hits.map(([, k]) => k)).size > 1) warnings.push(`${where}: ${hits.slice(0, 4).map(([l, k]) => `"${l}" shows ${k}`).join(', ')}, and stands apart from that answer. Begin the label with the letter, then the place, the same for each: "${hits[0]![1]}: on the phone". How it is now begins with "Now:"`);
      if (!i.advice) warnings.push(`${where}: no advice. Say which option you would take`);
    }
    if ((i.options || i.tick) && !i.videos?.length && !Object.values<any>(i.options || {}).some((x) => x?.video) && MOTION.test([i.name, ...Object.values<any>(i.options || {}).map((x) => x?.text ?? x)].join('\n'))) this.still.push(i.id);
    for (const l of i.links || []) if (!/^(https?:\/\/|\.{0,2}\/|[\p{L}\p{N}_-]+[./])/u.test(l.href || '') || /^\s*(javascript|data):/i.test(l.href || '')) errors.push(`${where}: the link ${l.href} is not a web address or a path`);
    if (i.kind && !['start', 'step', 'choice', 'end'].includes(i.kind)) errors.push(`${where}: kind is start, step, choice or end`);
    o.print = sha('print' in i ? String(i.print) : JSON.stringify(without(o, 'advice', 'tag', 'tags', 'next', 'auto', 'from', 'at', ...(i.at ? ['pics'] : []))), 8);
    if ('print' in i) o.own = 1;
    // after the fingerprint: how two pictures are shown is no change of the thing
    if (o.pics && !i.at) { pairPictures(o.pics, i.pics); this.#sizes(o.pics, where); }
    return o;
  }

  #read() {
    const { raw, errors, warnings, base } = this, seen = new Set<string>(), names = new Set<string>(); this.#unknown(raw, TOP_KEYS, 'content');
    if (!raw.project) errors.push('content: "project" is missing');
    const subjects = (x: unknown, where: string) => { for (const k of [x ?? []].flat()) if (!(k as string in SUBJECTS)) errors.push(`${where}: ${k} is not one of ${Object.keys(SUBJECTS).join(', ')}`); };
    for (const l of raw.leftOut || []) { const where = `leftOut ${l.what || '?'}`; this.#unknown(l, new Set(['what', 'why', 'files', 'part', 'all']), where); if (!l.what || !l.why) errors.push(`${where}: say "what" is left out, and "why"`); subjects(l.part, where); }
    for (const p of raw.parts || []) {
      subjects(p.holds, `part ${p.id}`);
      this.#unknown(p, PART_KEYS, `part ${p.id}`);
      for (const k of ['id', 'name']) if (!p[k]) errors.push(`a part has no "${k}"`);
      if (names.has(p.id)) errors.push(`the part id ${p.id} is used twice`);
      names.add(p.id);
      const secs = p.sections?.length ? p.sections : [{ id: 'all', name: p.name || '', ...Object.fromEntries(Object.entries(p).filter(([k]) => SECTION_KEYS.has(k) && k !== 'id' && k !== 'name')) }], out: Section[] = [];
      secs.flatMap((g: any) => (g.flow && g.file ? this.#drawn(g, secs.length > 1 || !!p.sections?.length) : [g])).forEach((given: any, n: number) => {
        const s = { ...given, name: given.name ?? p.name ?? '', id: given.id ?? String(n + 1) }; this.#unknown(s, SECTION_KEYS, `section ${s.name}`);
        const items = [...(s.items || [])];
        if (s.file) { const f = join(base, s.file); if (isFile(f)) items.push(...chapters(`${p.id}-${s.id}`, readText(f))); else errors.push(`${s.name}: there is no file ${s.file}`); }
        s.items = items.map((i) => this.#item(i, s, seen)).filter(Boolean);
        if (s.seen) this.#beside(s);
        if (!s.items.length && !s.trees?.length) { warnings.push(`${p.name} / ${s.name}: empty, so it is left out`); return; }
        if (!s.flow && s.items.some((i: Item) => i.next)) errors.push(`${s.name}: "next" needs "flow": true on the section`);
        out.push(without(s, 'file', 'maxSide', 'seen') as Section);
      });
      if (out.length) this.parts.push({ id: p.id, name: p.name, say: p.say ?? '', group: p.group ?? 'The project', sections: out });
    }
    for (const p of raw.past || []) {
      const where = `past ${p.id || p.name || '?'}`; this.#unknown(p, new Set(['id', 'name', 'answer', 'text', 'when', 'later', 'pic', 'plain']), where);
      if (!isId.test(String(p.id ?? ''))) { errors.push(`${where}: "id" is the code that the texts use, such as D3`); continue; }
      if (!p.plain && !p.name && !p.later) errors.push(`${where}: say in "name" what it was, or in "later" what changed it`);
      const { pic, ...rest } = p, shot = pic ? this.#pic(pic, where) : null; this.past.push({ ...rest, name: p.name ?? '', ...(shot ? { pic: shot } : {}) });
    }
    this.#flows(); this.#trees();
  }

  /** "flow" with "file": every flow chart of the document becomes a map. "items" adds pictures or words to its steps, by their id. */
  #drawn(g: any, many: boolean): any[] {
    const f = join(this.base, g.file); if (!isFile(f)) { this.errors.push(`${g.name || g.id}: there is no file ${g.file}`); return []; }
    const all = charts(readText(f)), own = new Map<string, any>((g.items || []).map((i: any) => [i.id, i])); if (!all.length) { this.errors.push(`${g.name || g.id}: there is no flow chart (\`\`\`mermaid, flowchart) in ${g.file}`); return []; }
    const out = all.map((c) => { const at = `${many && g.id ? g.id + '-' : ''}${c.id}`; return { ...without(g, 'file', 'items'), id: at, name: c.name, intro: c.intro || g.intro, drawn: 1, items: c.steps.map((x) => { const id = `${at}-${x.id}`, more = own.get(id); own.delete(id); return { ...x, next: x.next.map((n) => ({ ...n, to: `${at}-${n.to}` })), ...more, id }; }) }; });
    for (const k of own.keys()) this.errors.push(`${g.name || g.id}: ${k} is not a step in ${g.file}. Steps are named like ${out[0]!.items[0]!.id}`); return out;
  }

  /** "seen": what each picture shows. The rows of the table then stand under the pictures. It comes after the fingerprints: a text is not another one because it stands elsewhere. */
  #beside(s: any) {
    const files = [s.seen].flat(), there = files.filter((x) => isFile(join(this.base, x))); if (!there.length) { this.warnings.push(`${s.name}: there is no ${files.join(' or ')}, so its texts stand without a picture. shots.ts writes it`); return; }
    if (!s.cols?.length) { this.errors.push(`${s.name}: "seen" is for a table with "cols"`); return; }
    const lists = there.map((x) => readContent(join(this.base, x))), bad = lists.find((l) => !Array.isArray(l) || l.some((x) => typeof x?.pic !== 'string' || !Array.isArray(x.words))); if (bad) { this.errors.push(`${there[lists.indexOf(bad)]}: each picture is {"pic": "phone/pay.png", "name": "Pay", "words": ["Pay now"]}`); return; }
    const { groups, rest, at } = beside<any>(s.items, lists.flatMap((l: any[], n) => l.map((x) => ({ ...x, pic: join(dirname(there[n]!), x.pic) }))).filter((x) => isFile(join(this.base, x.pic)))), used = new Set<string>(); this.placed[0] += s.items.length - rest.length; this.placed[1] += s.items.length; if (!groups.length) return;
    for (const { screen, rows } of groups) { const name = screen.name || screen.pic, pic = this.#pic({ src: screen.pic }, s.name, '', s.maxSide || 900); for (const r of rows) { delete r.head; delete r.at; const l = at.get(r)?.filter(isBox); if (l?.length) r.at = l; } rows[0].head = used.has(name) ? `${name} (${used.size + 1})` : name; used.add(name); rows[0].pics = [{ ...pic, screen: 1 }, ...(rows[0].pics || [])]; }
    if (rest.length && !rest[0].head) rest[0].head = 'Not on any picture yet'; s.items = [...groups.flatMap((g) => g.rows), ...rest];
  }

  #flows() {
    const { errors, warnings } = this, flows = this.parts.flatMap((p) => p.sections).filter((s) => s.flow), ids = new Map(flows.flatMap((s) => s.items).map((i) => [i.id, i]));
    for (const s of flows) for (const i of s.items) {
      const where = `${s.name} / ${i.id}`; i.next = (i.next || []).map((n: any) => (typeof n === 'string' ? { to: n } : n));
      for (const { to, label = '' } of i.next) {
        if (!ids.has(to)) errors.push(`${where}: leads to ${to}, which is not a step of a flow`);
        if (!(s as any).drawn && (label.length > 28 || Math.max(...label.split(/\s+/).map((w) => w.length)) > 14)) warnings.push(`${where}: the label "${label}" is too long for the map. Two lines of 14 characters fit`);
      }
      if (!i.next.length && i.kind !== 'end') warnings.push(`${where}: a dead end. Nothing follows, and it is not marked as an end`);
      if (i.kind === 'choice' && i.next.length < 2) warnings.push(`${where}: a choice with fewer than two ways out`);
    }
    for (const s of flows) {
      const here = new Set(s.items.map((i) => i.id)), starts = s.items.filter((i) => i.kind === 'start').map((i) => i.id), found = new Set(starts.length ? starts : [s.items[0]!.id]);
      for (const o of flows) if (o !== s) for (const i of o.items) for (const n of i.next!) if (here.has(n.to)) found.add(n.to);
      for (const r of found) for (const n of ids.get(r)!.next!) if (here.has(n.to)) found.add(n.to); // a set can grow while it is read
      for (const i of s.items) if (!found.has(i.id)) warnings.push(`${s.name} / ${i.id}: no way leads here`);
      delete (s as any).drawn;
    }
  }

  /** Generations: "from" names the parents. A section with "layout": "tree" shows them side by side. */
  #trees() {
    const { errors } = this, sections = this.parts.flatMap((p) => p.sections), items = new Map(sections.flatMap((s) => s.items).map((i) => [i.id, i])), state = new Map<string, 1 | 2>();
    for (const i of items.values()) {
      if (typeof i.from === 'string') i.from = [i.from];
      for (const f of i.from || []) if (!items.has(f)) errors.push(`${i.name}: comes from ${f}, which is not on the page`);
    }
    for (const k of items.keys()) { // without recursion, so that a long line of versions is no problem
      if (state.has(k)) continue;
      const stack: [string, string[]][] = [[k, [...(items.get(k)!.from || [])]]]; state.set(k, 1);
      while (stack.length) {
        const [at, rest] = stack.at(-1)!, n = rest.shift();
        if (n === undefined) { state.set(at, 2); stack.pop(); }
        else if (!items.has(n)) continue;
        else if (state.get(n) === 1) { errors.push(`${items.get(n)!.name}: comes from itself, by way of ${items.get(at)!.name}`); break; }
        else if (!state.has(n)) { state.set(n, 1); stack.push([n, [...(items.get(n)!.from || [])]]); }
      }
    }
    for (const s of sections) {
      if (s.layout && !['grid', 'tree'].includes(s.layout)) errors.push(`${s.name}: layout is grid or tree`);
      if (s.layout !== 'tree') { if (s.trees?.length || s.gens?.length) errors.push(`${s.name}: "trees" and "gens" need "layout": "tree"`); continue; }
      s.trees = (s.trees || []).map((t: any): Tree => (typeof t === 'string' ? { of: t } : { ...t }));
      for (const t of s.trees) {
        this.#unknown(t, new Set(['of', 'note', 'tags']), `${s.name}, tree ${t.of}`);
        if (!items.has(t.of)) errors.push(`${s.name}: there is no ${t.of} to show a tree of`);
      }
    }
  }

  /** A number such as D3 or N12 is never used twice: an old answer would point at the wrong thing. */
  ledger(write: boolean): void {
    const path = join(this.base, 'used-numbers.json'), old = load<Record<string, string>>(path, {}), now = { ...old };
    for (const i of this.parts.flatMap((p) => p.sections.flatMap((s) => s.items))) {
      if (!(i.options || i.tick) || !/^[A-Z]{1,2}\d+$/.test(i.id)) continue;
      if (old[i.id] && old[i.id] !== i.name) this.warnings.push(`${i.id} was "${old[i.id]}" and is now "${i.name}". If it is another thing, give it a new number`);
      now[i.id] = i.name;
    }
    if (write && JSON.stringify(now) !== JSON.stringify(old)) save(path, now);
  }

  /** The colors and the font of the page. */
  theme(): Record<string, string> {
    const { errors, base } = this, theme = this.raw.theme || {}; let accent: string = theme.accent ?? '#3457d5';
    if (!COLOR.test(accent)) { errors.push('theme: accent is a color like #3457d5'); accent = '#3457d5'; }
    const [r, g, b] = [1, 3, 5].map((k) => { const c = parseInt(accent.slice(k, k + 2), 16) / 255; return c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }) as [number, number, number];
    const fonts: string[] = [theme.font || []].flat(); let face = '';
    fonts.forEach((name, n) => {
      const f = join(base, name); if (!isFile(f)) { errors.push(`theme: there is no font ${name}`); return; }
      face += `@font-face{font-family:Project${n};src:url(data:font/${extname(f).slice(1)};base64,${readFileSync(f).toString('base64')})}`;
    });
    return { FONT: face, HEAD_FONT: fonts.map((_, n) => `Project${n},`).join(''), ACCENT: accent, ON_ACCENT: .2126 * r + .7152 * g + .0722 * b > .179 ? '#111' : '#fff', SCHEME: ['light', 'dark'].includes(theme.mode) ? theme.mode : 'light dark' };
  }
}
