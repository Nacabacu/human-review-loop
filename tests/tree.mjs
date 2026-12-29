// The family trees: lines, choosing, ticking a whole tree, filters, "next". node tests/tree.mjs [picture.png]
import { execFileSync } from 'node:child_process'; import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { chrome, nap } from '../skills/human-review-loop/scripts/chrome.mjs';
const d = mkdtempSync(join(tmpdir(), 'hr-')), build = new URL('../skills/human-review-loop/scripts/build.py', import.meta.url).pathname; let bad = 0; const ok = (t, g, more = '') => { if (!g) bad++; console.log(g ? 'ok  ' : 'FAIL', t, g ? '' : more); };
const b = await chrome(), js = b.js, pic = (c) => { const f = c.slice(1) + '.svg'; writeFileSync(join(d, f), `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><circle cx="60" cy="60" r="50" fill="${c}"/></svg>`); return [f]; };
const it = (id, from, more = {}) => ({ id, name: 'Name ' + id, from, pics: pic('#' + (0x3355aa + id.charCodeAt(0) * 0x10501).toString(16).slice(-6)), ...more }), T = { tick: true };
const parts = [
  { id: 'trees', name: 'Trees', layout: 'tree', gens: ['Seeds', 'Plants', 'Flowers'], trees: ['p', { of: 'q', note: '2 more to come', tags: ['Later'] }, { of: 'r', tags: ['Self'] }], items: [it('x', ['p'], T), it('y', ['p'], T), it('z', ['p'], { pics: [], tag: 'not drawn' }), it('w', ['r'], T)] },
  { id: 'plants', name: 'Plants', items: [it('p', ['a', 'b']), it('q', ['b', 'c']), it('r', ['c', 'c'])] }, { id: 'seeds', name: 'Seeds', items: ['a', 'b', 'c'].map((k) => it(k)) },
  { id: 'free', name: 'Without a list', layout: 'tree', items: [it('m1'), it('m2', 'm1'), it('n1'), it('m3', ['m2']), it('n2', ['n1', 'm9']), it('m9')] }];
const nodes = (n) => js(`[...document.querySelectorAll('.tree')][${n}].items.map((i) => i.id).join('')`), press = (id, n = 0) => js(`[...document.querySelectorAll('.tree')][${n}].querySelector('[data-m="${id}"]').click()`), says = (q) => js(`document.querySelector('${q}')?.textContent || ''`);
const paths = (q) => js(`document.querySelectorAll('.tree:first-of-type .gens path${q}').length`), trees = () => js(`[...document.querySelectorAll('.tree')].map((t) => t.t.of).join('')`);
try {
  writeFileSync(join(d, 'content.json'), JSON.stringify({ project: 'T', parts })); execFileSync(process.env.PY || 'python3', [build, join(d, 'content.json')]); await b.size(1280, 800, {}); await b.go(join(d, 'human-review.html')); await nap(200);
  await js('review.open(review.data.parts[0])'); await nap(100);
  ok('three trees', (await trees()) === 'pqr'); ok('a tree has parents, itself and children', (await nodes(0)) === 'abpxyz', await nodes(0)); ok('a line from every parent to every child', (await paths('')) === 5);
  ok('the first open one is chosen, with its way back lit', /Name x/.test(await says('.chosen h3')) && (await paths('.lit')) === 3); ok('its generation is said', (await says('.chosen .which')) === 'Flowers');
  await press('p'); ok('the one in the middle lights every line', (await paths('.lit')) === 5); ok('a pair of the same is shown once', /Name c × 2/.test(await js(`document.querySelectorAll('.tree')[2].textContent`)) && (await nodes(2)) === 'crw'); ok('the note is there', /2 more to come/.test(await says('.note')));
  const at = await js(`(() => { const L = document.querySelector('.tree').querySelector('path').getBoundingClientRect(), G = [...document.querySelector('.tree').querySelectorAll('.gen')].map((g) => g.querySelector('.pic').getBoundingClientRect()); return Math.abs(L.left - G[0].right) < 6 && G[0].right < G[1].left && G[1].right < G[2].left; })()`); ok('generations stand side by side and lines touch the pictures', at);
  if (process.argv[2]) writeFileSync(process.argv[2], await b.shot(true));
  await js(`document.querySelector('.whole').click()`); ok('a whole tree can be ticked at once', /Looks good, Trees \(2 of 3\): x y/.test(await js('review.answer().text')) && await js(`document.querySelector('.whole').hidden`));
  await js(`document.getElementById('next').click()`); ok('"next" finds the open one in another tree', /Name w/.test(await js(`document.querySelectorAll('.tree')[2].querySelector('.chosen h3').textContent`)));
  await js(`[...document.querySelectorAll('.chips button')].find((b) => b.textContent === 'Later').click()`); ok('filter by word', (await trees()) === 'q');
  await js(`review.open(review.data.parts[2]); document.querySelector('#i-b .kin').click()`); ok('from a parent to all its trees', (await trees()) === 'pq' && /2 of 3 trees, all with Name b/.test(await says('.count')), await trees());
  await press('p'); await press('b'); await js(`document.querySelector('.tree').querySelector('.talk').click(); (() => { const x = document.querySelector('.tree .say textarea'); x.value = 'rounder'; x.oninput(); })()`); ok('a comment on a parent, written in the tree', /\[b\] Seeds: Name b\n\s+→ rounder/.test(await js('review.answer().text'))); ok('and seen in its other tree', await js(`document.querySelectorAll('.tree')[1].querySelector('[data-m=b]').classList.contains('issaid')`));
  await js(`review.visit(review.items.get('y'))`); ok('a visit opens the right tree', /Name y/.test(await says('.chosen h3')));
  await js(`document.querySelector('.chosen .pics button').click(); document.getElementById('following').click()`); ok('large: on to the next tree', (await says('#big-title')) === 'Name b' || (await says('#big-title')) === 'Name z', await says('#big-title')); await js(`document.getElementById('shut').click()`);
  await js('review.open(review.data.parts[3])'); ok('without a list, what hangs together is a tree', (await js(`[...document.querySelectorAll('.tree')].map((t) => t.t.all.slice().sort().join('')).join(' ')`)) === 'm1m2m3 m9n1n2');
  ok('no errors', !b.errors.length, b.errors.join(' '));
} catch (e) { bad++; console.log('FAIL', e.message); } finally { await b.close(); rmSync(d, { recursive: true, force: true }); }
process.exit(bad ? 1 : 0);
