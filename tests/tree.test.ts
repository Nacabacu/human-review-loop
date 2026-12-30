// The family trees: lines, choosing, ticking a whole tree, filters, "next". node tests/tree.test.ts [picture.png]
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chrome, nap } from '../skills/human-review-loop/scripts/chrome.ts';
import { ok, run, test, type } from './lib.ts';

let d = '';
const b = await chrome(), js = b.js, pic = (c: string) => { const f = c.slice(1) + '.svg'; writeFileSync(join(d, f), `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><circle cx="60" cy="60" r="50" fill="${c}"/></svg>`); return [f]; };
const it = (id: string, from?: string | string[], more = {}) => ({ id, name: 'Name ' + id, from, pics: pic('#' + (0x3355aa + id.charCodeAt(0) * 0x10501).toString(16).slice(-6)), ...more }), T = { tick: true };
const parts = () => [
  { id: 'trees', name: 'Trees', layout: 'tree', gens: ['Seeds', 'Plants', 'Flowers'], trees: ['p', { of: 'q', note: '2 more to come', tags: ['Later'] }, { of: 'r', tags: ['Self'] }], items: [it('x', ['p'], T), it('y', ['p'], T), it('z', ['p'], { pics: [], tag: 'not drawn' }), it('w', ['r'], T)] },
  { id: 'plants', name: 'Plants', items: [it('p', ['a', 'b']), it('q', ['b', 'c']), it('r', ['c', 'c'])] }, { id: 'seeds', name: 'Seeds', items: ['a', 'b', 'c'].map((k) => it(k)) },
  { id: 'free', name: 'Without a list', layout: 'tree', items: [it('m1'), it('m2', 'm1'), it('n1'), it('m3', ['m2']), it('n2', ['n1', 'm9']), it('m9')] }];
const nodes = (n: number) => js<string>(`[...document.querySelectorAll('.tree')[${n}].querySelectorAll('[data-m]')].map((i) => i.dataset.m).sort().join('')`), press = (id: string, n = 0) => js(`[...document.querySelectorAll('.tree')][${n}].querySelector('[data-m="${id}"]').click()`), says = (q: string) => js(`document.querySelector('${q}')?.textContent || ''`);
const paths = (q: string) => js(`document.querySelectorAll('.tree:first-of-type .gens path${q}').length`), trees = () => js(`[...document.querySelectorAll('.tree')].map((t) => t.dataset.of).join('')`);
await test(async (folder) => {
  d = folder;
  writeFileSync(join(d, 'content.json'), JSON.stringify({ project: 'T', parts: parts() })); run('build.ts', join(d, 'content.json')); await b.size(1280, 800, {}); await b.go(join(d, 'human-review.html')); await nap(200);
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
  await press('p'); await press('b'); await js(`document.querySelector('.tree').querySelector('.talk').click(); review.flush(); ` + type(`document.querySelector('.tree .say textarea')`, 'rounder')); ok('a comment on a parent, written in the tree', /\[b\] Seeds: Name b\n\s+→ rounder/.test(await js('review.answer().text'))); ok('and seen in its other tree', await js(`document.querySelectorAll('.tree')[1].querySelector('[data-m=b]').classList.contains('issaid')`));
  await js(`review.visit(review.items.get('y'))`); ok('a visit opens the right tree', /Name y/.test(await says('.chosen h3')));
  await js(`document.querySelector('.chosen .pics button').click(); review.flush(); document.getElementById('following').click()`); ok('large: on to the next tree', (await says('#big-title')) === 'Name b' || (await says('#big-title')) === 'Name z', await says('#big-title')); await js(`document.getElementById('shut').click()`);
  await js('review.open(review.data.parts[3])'); ok('without a list, what hangs together is a tree', (await js(`[...document.querySelectorAll('.tree')].map((t) => [...t.querySelectorAll('[data-m]')].map((i) => i.dataset.m).sort().join('')).join(' ')`)) === 'm1m2m3 m9n1n2');
  ok('no errors', !b.errors.length, b.errors.join(' '));
}, () => b.close());
