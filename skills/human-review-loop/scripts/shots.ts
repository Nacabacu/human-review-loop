#!/usr/bin/env node
// Takes pictures and films of web pages, without a window and without sound, for the review page.
//   node shots.ts review/shots.json                 a film that is there already is kept
//   node shots.ts review/shots.json --again pay     films this one again, because what it shows has changed
// {"out": "shots", "sizes": {"desktop": [1280, 800], "phone": [390, 844]}, "schemes": ["light", "dark"],
//  "pages": [{"id": "home", "url": "http://localhost:3000/"},
//            {"id": "cart", "url": "http://localhost:3000/cart", "run": "document.querySelector('#open').click()", "wait": 800, "full": true}],
//  "films": [{"id": "pay", "url": "http://localhost:3000/cart", "size": "phone", "steps": [{"tap": "Pay"}, {"tap": "#card"}, {"type": "4242"}, {"scroll": 300}, {"key": "ArrowRight", "hold": 900}, {"wait": 1000}]}]}
// Paths are relative to that file. Pictures: out/<size>/<id>.png, and out/<size>-dark/<id>.png when there are two schemes. A size under 600 wide counts as a phone.
// "run" is JavaScript that brings the page into the state you want. It can also draft an idea without touching the project, by changing the page's style or text.
// "full" takes the whole page from top to bottom, with pictures that load late. Bars that stick to the window appear once, where they are at the top.
// All pages share one browser, so what a page remembers is still there for the next one. "fresh": true gives a page an empty browser.
// A picture that looks the same as the one that is there already is not written again: Chrome never draws a page twice in exactly the same way, and the old file is the one the person has seen.
// Films: out/<size>/<id>.mp4 (.webm in a Chromium without mp4). "tap" is a CSS selector or the words on the thing, or [x, y]. A dot shows where it was pressed. "run" comes before the film.
// A page that fails gets no picture, and the program ends with an error. A page that is wider than its window is named.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { chrome, nap, type Browser, type Message } from './chrome.ts';
import { fromFrames, type Frame } from './film.ts';
import { lookTheSame, readPng } from './png.ts';

type Page = { id: string; url: string; run?: string; wait?: number; full?: boolean; fresh?: boolean; sizes?: string[] };
type Step = { tap?: string | [number, number]; type?: string; key?: string; hold?: number; scroll?: number; wait?: number; run?: string };
type Film = { id: string; url: string; run?: string; wait?: number; size?: string; steps: Step[]; fresh?: boolean };
type Config = { out?: string; sizes?: Record<string, [number, number]>; schemes?: string[]; pages?: Page[]; films?: Film[] };

const { values, positionals: [file] } = parseArgs({ allowPositionals: true, options: { again: { type: 'string', multiple: true } } }); if (!file) { console.error('node shots.ts <shots.json> [--again film]'); process.exit(2); }
const c: Config = JSON.parse(readFileSync(file, 'utf8')), base = dirname(resolve(file)), out = resolve(base, c.out || 'shots'), schemes = c.schemes || ['light'], again = values.again || [];
const sizes = c.sizes || { desktop: [1280, 800], phone: [390, 844] }, where = (url: string) => new URL(url, pathToFileURL(base + '/')).href; let bad = 0, n = 0, films = 0, kept = 0;
const LATE = `(async () => { document.querySelectorAll('img').forEach((i) => (i.loading = 'eager')); for (let y = 0; y < Math.min(document.documentElement.scrollHeight, 12000); y += innerHeight) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } await Promise.race([Promise.all([...document.images].map((i) => i.decode().catch(() => 0))), new Promise((r) => setTimeout(r, 5000))]); scrollTo(0, 0); await new Promise((r) => setTimeout(r, 100)); })()`;
const same = (old: Buffer, now: Buffer) => { if (old.equals(now)) return true; const a = readPng(old), b = readPng(now); return !!(a && b && lookTheSame(a, b)); };
const fail = (what: string, e: unknown) => { bad++; console.log('FAIL', what, (e as Error).message.split('\n')[0]); };
async function ready(b: Browser, p: Page | Film) {
  await b.go(where(p.url)); await b.js('document.fonts.ready.then(() => 1)'); if (p.run) await b.js(`(async () => { ${p.run} })()`); await nap(p.wait ?? 300);
}

// ---- films: real presses and keys, and a dot where the finger is
const FIND = `(what) => { let e = null; try { e = document.querySelector(what); } catch { /* words, not a selector */ }
  if (!e) { const own = (x) => (x.getAttribute?.('aria-label') || x.value || x.innerText || '').trim(), all = [...document.querySelectorAll('button,a,label,input,summary,[role],[onclick],li,td,p,span,h1,h2,h3,div')].filter((x) => x.getBoundingClientRect().width); e = all.find((x) => own(x) === what) || all.filter((x) => own(x).includes(what)).at(-1); }
  if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }`;
const DOT = `(x, y) => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;width:36px;height:36px;margin:-18px 0 0 -18px;border-radius:50%;background:#0006;border:3px solid #fffd;box-sizing:border-box;left:' + x + 'px;top:' + y + 'px'; document.documentElement.append(d); d.animate([{ opacity: 0, transform: 'scale(1.6)' }, { opacity: 1, transform: 'scale(1)', offset: .3 }, { opacity: 1, offset: .7 }, { opacity: 0, transform: 'scale(.8)' }], 700).onfinish = () => d.remove(); }`;
const CODES: Record<string, number> = { Enter: 13, Escape: 27, Tab: 9, Backspace: 8, ' ': 32, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Shift: 16 };
async function act(b: Browser, s: Step) {
  if (s.run) await b.js(`(async () => { ${s.run} })()`);
  if (s.tap) {
    const at = Array.isArray(s.tap) ? s.tap : await b.js<[number, number] | null>(`(${FIND})(${JSON.stringify(s.tap)})`); if (!at) throw new Error(`there is nothing to tap called ${s.tap}`);
    await b.js(`(${DOT})(${at.join()})`); await nap(250); const [x, y] = at; for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) { await b.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 }); if (type === 'mousePressed') await nap(s.hold ?? 60); }
    await nap(500);
  }
  if (s.type) for (const text of s.type) { await b.send('Input.insertText', { text }); await nap(70); }
  if (s.key) {
    const code = CODES[s.key] ?? s.key.toUpperCase().charCodeAt(0), k = { key: s.key, code: s.key === ' ' ? 'Space' : s.key.length === 1 ? 'Key' + s.key.toUpperCase() : s.key, windowsVirtualKeyCode: code, ...(s.key.length === 1 ? { text: s.key } : s.key === 'Enter' ? { text: '\r' } : {}) };
    await b.send('Input.dispatchKeyEvent', { type: 'keyDown', ...k }); await nap(s.hold ?? 60); await b.send('Input.dispatchKeyEvent', { type: 'keyUp', ...k }); await nap(150);
  }
  if (s.scroll) { await b.js(`window.scrollBy({ top: ${Number(s.scroll)}, behavior: 'smooth' })`); await nap(700); }
  if (s.wait) await nap(s.wait);
}
async function film(f: Film) {
  const size = f.size || Object.keys(sizes).at(-1)!, wh = sizes[size]; if (!wh) throw new Error(`there is no size ${size}`); const dir = join(out, size), there = ['.mp4', '.webm'].map((s) => join(dir, f.id + s)).find(existsSync);
  if (there && !again.includes(f.id)) { kept++; return; }
  const b = await chrome();
  try {
    await b.size(wh[0], wh[1], { mobile: wh[0] < 600, scale: wh[0] < 600 ? 2 : 1 }); await ready(b, f); const frames: Frame[] = [], t = Date.now() / 1000;
    const hear = (m: Message) => { if (m.method !== 'Page.screencastFrame') return; frames.push({ at: m.params.metadata.timestamp, data: m.params.data }); b.send('Page.screencastFrameAck', { sessionId: m.params.sessionId }).catch(() => {}); };
    b.heard.push(hear); await b.send('Page.startScreencast', { format: 'jpeg', quality: 85, maxWidth: wh[0] * 2, maxHeight: wh[1] * 2 }); await nap(400);
    for (const [k, s] of f.steps.entries()) await act(b, s).catch((e) => { throw new Error(`step ${k + 1}: ${(e as Error).message}`); });
    await nap(600); await b.send('Page.stopScreencast'); b.heard.splice(b.heard.indexOf(hear), 1); if (!frames.length) throw new Error('no picture came from the browser');
    const made = await fromFrames(b, frames, Math.max(Date.now() / 1000, t)); mkdirSync(dir, { recursive: true }); const to = there && there.endsWith(made.suffix) ? there : join(dir, f.id + made.suffix); writeFileSync(to, made.bytes); films++; console.log(`film ${to}, ${(made.bytes.length / 1e6).toFixed(1)} MB`);
  } finally { await b.close(); }
}

if (c.pages?.length) {
  const shared = await chrome();
  try {
    for (const [name, [w, h]] of Object.entries(sizes)) for (const scheme of schemes) {
      const dir = join(out, name + (schemes.length > 1 && scheme === 'dark' ? '-dark' : '')); mkdirSync(dir, { recursive: true });
      for (const p of c.pages) {
        if (p.sizes && !p.sizes.includes(name)) continue;
        const b = p.fresh ? await chrome() : shared;
        try {
          await b.size(w, h, { mobile: w < 600, scale: w < 600 ? 2 : 1, dark: scheme === 'dark' }); await ready(b, p); if (p.full) await b.js(LATE);
          const wide = await b.js<number>('document.documentElement.scrollWidth'); if (wide > w + 1) console.log(`look at: ${p.id} is wider than the window (${name}, ${wide} of ${w} pixels)`);
          const to = join(dir, p.id + '.png'), pic = await b.shot(p.full); n++; if (!existsSync(to) || !same(readFileSync(to), pic)) writeFileSync(to, pic);
        } catch (e) { fail(`${name} ${scheme} ${p.id}`, e); } finally { if (p.fresh) await b.close(); }
      }
    }
  } finally { await shared.close(); }
}
for (const f of c.films || []) await film(f).catch((e) => fail('film ' + f.id, e));
console.log(`${n} pictures in ${out}${c.films?.length ? `, ${films} new films${kept ? `, ${kept} kept (--again ${c.films[0]!.id} films it again)` : ''}` : ''}${bad ? `, ${bad} failed` : ''}`); process.exit(bad ? 1 : 0);
