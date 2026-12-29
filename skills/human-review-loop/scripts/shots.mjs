#!/usr/bin/env node
// Takes pictures of web pages, without a window and without sound, for the review page.
//   node shots.mjs review/shots.json
// {"out": "shots", "sizes": {"desktop": [1280, 800], "phone": [390, 844]}, "schemes": ["light", "dark"], "pages": [
//    {"id": "home", "url": "http://localhost:3000/"},
//    {"id": "cart", "url": "http://localhost:3000/cart", "run": "document.querySelector('#open').click()", "wait": 800, "full": true}]}
// Paths are relative to that file. Pictures: out/<size>/<id>.png, and out/<size>-dark/<id>.png when there are two schemes. A size under 600 wide counts as a phone.
// "run" is JavaScript that brings the page into the state you want. It can also draft an idea without touching the project, by changing the page's style or text.
// "full" takes the whole page from top to bottom, with pictures that load late. Bars that stick to the window appear once, where they are at the top.
// All pages share one browser, so what a page remembers is still there for the next one. "fresh": true gives a page an empty browser.
// A picture that looks the same as the one that is there already is not written again: Chrome never draws a page twice in exactly the same way, and the old file is the one the person has seen.
// A page that fails gets no picture, and the program ends with an error. A page that is wider than its window is named.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chrome, nap } from './chrome.mjs';

const file = process.argv[2]; if (!file) { console.error('node shots.mjs <shots.json>'); process.exit(2); }
const c = JSON.parse(readFileSync(file, 'utf8')), base = dirname(resolve(file)), out = resolve(base, c.out || 'shots'), schemes = c.schemes || ['light'];
const sizes = Object.entries(c.sizes || { desktop: [1280, 800], phone: [390, 844] }); let bad = 0, n = 0;
const LATE = `(async () => { document.querySelectorAll('img').forEach((i) => (i.loading = 'eager')); for (let y = 0; y < Math.min(document.documentElement.scrollHeight, 12000); y += innerHeight) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } await Promise.race([Promise.all([...document.images].map((i) => i.decode().catch(() => 0))), new Promise((r) => setTimeout(r, 5000))]); scrollTo(0, 0); await new Promise((r) => setTimeout(r, 100)); })()`;
const same = (b, old, now) => old.equals(now) || b.go('data:text/html,').then(() => b.js(`(async () => {
  const [x, y] = await Promise.all(${JSON.stringify([old, now].map((f) => f.toString('base64')))}.map(async (t) => { const i = await createImageBitmap(new Blob([Uint8Array.from(atob(t), (c) => c.charCodeAt(0))])), c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height); }));
  if (x.width !== y.width || x.height !== y.height) return false; let far = 0, most = 0; for (let n = 0; n < x.data.length; n += 4) { const d = Math.max(Math.abs(x.data[n] - y.data[n]), Math.abs(x.data[n + 1] - y.data[n + 1]), Math.abs(x.data[n + 2] - y.data[n + 2])); if (d > 16) far++; if (d > most) most = d; } return far <= 20 || most <= 64 && far <= x.width * x.height / 10000; })()`)); // the same rule as same_picture in rounds.py
const shared = await chrome();
try {
  for (const [name, [w, h]] of sizes) for (const scheme of schemes) {
    const dir = join(out, name + (schemes.length > 1 && scheme === 'dark' ? '-dark' : '')); mkdirSync(dir, { recursive: true });
    for (const p of c.pages) {
      if (p.sizes && !p.sizes.includes(name)) continue;
      const b = p.fresh ? await chrome() : shared;
      try {
        await b.size(w, h, { mobile: w < 600, scale: w < 600 ? 2 : 1, dark: scheme === 'dark' });
        await b.go(new URL(p.url, pathToFileURL(base + '/')).href);
        await b.js('document.fonts.ready.then(() => 1)'); if (p.run) await b.js(`(async () => { ${p.run} })()`); await nap(p.wait ?? 300); if (p.full) await b.js(LATE);
        const wide = await b.js('document.documentElement.scrollWidth'); if (wide > w + 1) console.log(`look at: ${p.id} is wider than the window (${name}, ${wide} of ${w} pixels)`);
        const to = join(dir, p.id + '.png'), pic = await b.shot(p.full); n++; if (!existsSync(to) || !(await same(b, readFileSync(to), pic))) writeFileSync(to, pic);
      } catch (e) { bad++; console.log('FAIL', name, scheme, p.id, e.message.split('\n')[0]); } finally { if (p.fresh) await b.close(); }
    }
  }
} finally { await shared.close(); }
console.log(n + ' pictures in ' + out + (bad ? ', ' + bad + ' failed' : '')); process.exit(bad ? 1 : 0);
