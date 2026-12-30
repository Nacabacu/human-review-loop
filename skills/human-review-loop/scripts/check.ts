#!/usr/bin/env node
// Uses a built review page like a person would, without a window: opens every part, answers, comments, points, copies, clears.
//   node check.ts review/human-review.html [folder for pictures]     the pictures show every part from top to bottom
// Nothing you answered yourself is touched: it runs in an empty browser.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { chrome, nap } from './chrome.ts';
import { sayUnread } from './common.ts';

const [page = '', dir] = process.argv.slice(2); if (!page) { console.error('node check.ts <human-review.html> [folder]'); process.exit(2); }
let bad = 0; const ok = (what: string, good: boolean, more = '') => { if (!good) bad++; console.log(good ? 'ok  ' : 'FAIL', what, more); };
const b = await chrome(), { js } = b; let shots = 0;
const shot = async (name: string, full = false) => { if (!dir) return; mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, String(++shots).padStart(2, '0') + '-' + name + '.png'), await b.shot(full)); };
const wide = `(() => { const w = innerWidth; return [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > w + 1 && !e.closest('.map,.scroll,dialog:not([open]),svg,pre'); }).slice(0, 3).map((e) => e.tagName + '.' + e.className); })()`;
try {
  for (const phone of [false, true]) {
    const size = phone ? 'phone' : 'desktop'; await b.size(phone ? 390 : 1280, phone ? 844 : 800, { mobile: phone, dark: phone });
    await b.go(resolve(page)); await nap(200);
    ok(size + ': the start leads to every part', await js(`document.querySelectorAll('.start button, .wait button').length === review.pages.length`)); await shot(size + '-start');
    const sections = await js<[number, number, string, number][]>(`review.pages.flatMap((p, x) => p.sections.map((s, y) => [x, y, p.id + '-' + s.id, s.items.length]))`), broken: string[] = [], over: string[] = [], missing: string[] = [], dark: string[] = [], films = await js<number>(`review.data.parts.flatMap((p) => p.sections.flatMap((s) => s.items.flatMap((i) => i.videos || []))).length`);
    for (const [x, y, name, n] of sections) {
      const r = await js(`(async () => { const p = review.pages[${x}], s = p.sections[${y}]; review.open(p, s); document.querySelector('.unfold')?.click(); review.flush(); for (let k = 0; k < 400 && document.getElementById('end'); k++) { scrollTo(0, document.body.scrollHeight); await new Promise((r) => setTimeout(r, 25)); }
        const wide = ${wide}; const there = (i) => !!document.getElementById('i-' + i.id)?.querySelector('.talk'), seen = s.items.filter((i) => { if (!there(i)) review.show(i); return there(i); }).length; // trees, texts and flows show one at a time
        const pics = [...document.querySelectorAll('#main img')]; pics.forEach((i) => (i.loading = 'eager')); const lost = (await Promise.all(pics.map((i) => i.decode().then(() => 0, () => 1)))).reduce((a, b) => a + b, 0);
        const films = [...document.querySelectorAll('#main video')], dark = (await Promise.all(films.map((v) => new Promise((y) => { if (v.readyState > 1) return y(0); v.addEventListener('loadeddata', () => y(0)); v.addEventListener('error', () => y(1)); if (v.error) y(1); v.preload = 'auto'; setTimeout(() => y(1), 15000); })))).reduce((a, b) => a + b, 0); scrollTo(0, 0); return { wide, seen, lost, dark }; })()`);
      if (r.seen !== n) missing.push(name + ' ' + r.seen + '/' + n); if (r.wide.length) over.push(name + ': ' + r.wide.join(' ')); if (r.lost) broken.push(name + ': ' + r.lost); if (r.dark) dark.push(name + ': ' + r.dark);
      if (dir && shots < 60) { // the whole part, up to 12000 pixels, and a map in its full width
        const w = await js(`(() => { document.querySelector('.bar').style.display = 'none'; const m = document.querySelector('.map'); if (!m || ${phone}) return 0; document.querySelector('.body').style.maxWidth = 'none'; return m.querySelector('svg').width.baseVal.value; })()`);
        if (w > 900) { await b.size(Math.min(5000, w + 420), 800, { dark: phone }); await nap(150); }
        await shot(size + '-' + name, true); if (w > 900) await b.size(1280, 800, { dark: phone });
        await js(`document.querySelector('.bar').style.display = ''; document.querySelector('.body').style.maxWidth = ''`);
      }
    }
    ok(size + ': every thing is there and can be commented on', !missing.length, missing.join(', ')); ok(size + ': nothing is wider than the window', !over.length, over.join('; ')); ok(size + ': every picture can be drawn', !broken.length, broken.join(', ')); if (films) ok(size + ': every film can be played', !dark.length, dark.join(', '));
  }
  await b.size(1280, 800, { dark: false }); await b.go(resolve(page) + ''); await js('localStorage.clear()'); await b.send('Page.reload'); await nap(500);
  const text = () => js<string>('review.answer().text'), item = (q: string) => js<string>(`[...review.items.values()].find((i) => ${q})?.id || ''`);
  ok('nothing to copy at first', (await text()) === '');
  const q = await item('i.options'), t = await item('i.tick'), any = await js(`[...review.items.values()].find((i) => i.id !== '${q}' && i.id !== '${t}')?.id || ''`), pic = await item('i.pics?.some((p) => p.src && (p.now || !p.tag))');
  for (const [x, what] of [[q, 'questions'], [t, 'ticks'], [pic, 'pictures']]) if (!x) console.log('skip', 'there are no ' + what + ' on this page');
  if (q) { await js(`review.visit(review.items.get('${q}')); document.querySelector('#i-' + CSS.escape('${q}') + ' .pick input').click()`); ok('an answer is in the text', (await text()).includes(`- ${q} \u2192 A: `)); await shot('answered'); }
  if (t) { await js(`review.visit(review.items.get('${t}')); (() => { const a = document.getElementById('i-${t}'), good = a.querySelector('.good'); if (good) return good.click(); a.querySelector('.zoom').click(); review.flush(); document.getElementById('fine').click(); document.getElementById('shut').click(); })()`); ok('a tick is in the text', /Looks good, .*\(1 of /.test(await text())); }
  if (any) { await js(`review.visit(review.items.get('${any}')); (() => { const a = document.getElementById('i-${any}'); a.querySelector('.talk')?.click(); review.flush(); const x = document.getElementById('i-${any}').querySelector('.say textarea'); x.value = 'first line\\nsecond \u0E44\u0E17\u0E22 <b>'; x.dispatchEvent(new Event('input', { bubbles: true })); })()`); ok('a comment is in the text', (await text()).includes(`[${any}]`) && (await text()).includes('second \u0E44\u0E17\u0E22 <b>')); }
  if (pic) {
    await js(`review.visit(review.items.get('${pic}')); review.large(review.items.get('${pic}'), review.items.get('${pic}').pics.findIndex((p) => p.src && (p.now || !p.tag)))`); await nap(200);
    const r = await js<[number, number]>(`(() => { const r = document.querySelector('#stage img').getBoundingClientRect(); return [r.left + r.width * .25, r.top + Math.min(r.height * .5, 200)]; })()`);
    for (const type of ['mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', { type, x: r[0], y: r[1], button: 'left', clickCount: 1 });
    await b.send('Input.insertText', { text: 'move this' }); await nap(50); await shot('pointed'); await js(`document.getElementById('shut').click()`); ok('a spot in a picture is in the text', /At 25% from the left, \d+% from the top( of ".*")?: move this/.test(await text()));
  }
  const before = await text(); await b.send('Page.reload'); await nap(500); ok('everything is still there after opening it again', (await text()) === before);
  await js(`document.getElementById('clear').click(); document.querySelector('#sure [value=yes]').click()`); await nap(50); ok('Clear empties it', (await text()) === '');
  await js(`document.getElementById('back').click()`); ok('Bring it back returns it', (await text()) === before);
  await js(`(() => { const f = document.getElementById('find'); f.value = 'zzqqxx'; f.dispatchEvent(new Event('input', { bubbles: true })); review.flush(); })()`); ok('search says when it finds nothing', await js(`document.getElementById('found').textContent.trim() === 'Nothing found'`));
  ok('no errors on the page', !b.errors.length, b.errors.slice(0, 3).join(' | ')); if (process.env.SHOW) console.log('\n' + before);
} catch (e) { bad++; console.log('FAIL', (e as Error).message); } finally { await b.close(); }
console.log(bad ? bad + ' FAILED' : 'all good'); sayUnread(dirname(resolve(page))); process.exit(bad ? 1 : 0);
