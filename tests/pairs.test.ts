// Before and after: the two pictures lie on each other in the large view, and only what has changed moves. node tests/pairs.test.ts
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chrome, nap } from '../skills/human-review-loop/scripts/chrome.ts';
import { ok, run, test } from './lib.ts';
import { png } from './project.ts';

const b = await chrome();
await test(async (d) => {
  const art = (name: string, n: number, w: number, h: number) => writeFileSync(join(d, name), png([n, 90, 160], { w, h })), pair = (id: string, more = '') => [{ label: 'Before' + more, src: id + '1.png' }, { label: 'After' + more, src: id + '2.png' }];
  art('c1.png', 10, 600, 500); art('c2.png', 90, 600, 500); art('l1.png', 20, 700, 560); art('l2.png', 80, 700, 900); art('w1.png', 30, 500, 400); art('w2.png', 70, 620, 400); art('t1.png', 40, 64, 40); art('t2.png', 60, 64, 48);
  const items = [
    { id: 'N1', name: 'Cart and list', tick: true, pics: [...pair('c', ': Cart'), ...pair('l', ': List')] }, { id: 'N2', name: 'A wider one', tick: true, pics: pair('w') },
    { id: 'N3', name: 'Said by hand', tick: true, pics: [{ label: 'Old frog', src: 't1.png', pair: 'Frog', tag: 'Then', pixel: true }, { label: 'New frog', src: 't2.png', pair: 'Frog', tag: 'Now', now: 1, pixel: true }] },
    { id: 'N4', name: 'No pair', pics: [{ label: 'Before: Cart', src: 'c1.png' }, { label: 'After: List', src: 'l2.png' }] }];
  const build = () => { writeFileSync(join(d, 'content.json'), JSON.stringify({ project: 'T', parts: [{ id: 'p', name: 'P', items }] })); return run('build.ts', join(d, 'content.json')); }, said = build();
  ok('two widths are named, a longer page is not', /look at:.*A wider|look at:.*N2.*500 by 400.*620 by 400/.test(said) && !/look at:.*N1.*by/.test(said) && !/look at:.*N3.*by/.test(said), said);
  const prints = () => b.js<string>(`['N1', 'N3'].map((k) => review.items.get(k).print).join()`), open = async () => { await b.go(join(d, 'human-review.html')); await nap(200); await b.js('review.open(review.data.parts[0])'); };
  // where the picture is, after a press on Before and on After
  const places = (id: string, k = 0) => b.js<number[][]>(`(async () => { const wait = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), at = []; review.large(review.items.get('${id}'), ${k}); await wait();
    for (const s of [0, 1, 0]) { document.querySelectorAll('#states button')[s].click(); await wait(); const i = document.querySelector('#stage img'); await i.decode(); await wait(); const r = i.getBoundingClientRect(); at.push([r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10) / 10)); } return at; })()`);
  const still = (l: number[][], n = 4) => l.every((r) => r.slice(0, n).join() === l[0]!.slice(0, n).join());
  for (const [w, h, mobile] of [[1280, 800, false], [1600, 1000, false], [390, 844, true]] as const) {
    await b.size(w, h, { mobile }); await open(); let l = await places('N1'); ok(`${w}: the picture stays where it is`, still(l), l);
    l = await places('N1', 2); ok(`${w}: a page that became longer begins at the same place, equally wide`, still(l, 3) && Math.abs(l[1]![3]! / l[1]![2]! - 900 / 700) < .01, l); l = await places('N3'); ok(`${w}: pixel art too`, still(l, 3), l);
  }
  await b.size(1280, 800); await open(); await places('N1');
  ok('both pictures have a button', await b.js(`[...document.querySelectorAll('#views button')].map((x) => x.textContent).join() + ' ' + [...document.querySelectorAll('#states button')].map((x) => x.textContent).join()`) === 'Cart,List Before,After'); ok('own words for the two', (await places('N3'), await b.js(`[...document.querySelectorAll('#states button')].map((x) => x.textContent).join()`)) === 'Then,Now');
  await places('N1'); ok('a yes can be given while the old picture is there', await b.js(`document.querySelector('#fine').click(), review.flush(), /Looks good.*N1/.test(review.answer().text)`)); ok('but nobody points at what is gone', await b.js(`document.querySelector('#stage img').click(), !document.querySelector('#pins textarea')`));
  // the old picture stays until the new one can be shown: the place is never empty in between
  ok('nothing blinks', await b.js(`(async () => { const i = document.querySelector('#stage img'), h = i.getBoundingClientRect().height; document.querySelectorAll('#states button')[1].click(); await Promise.resolve(); const j = document.querySelector('#stage img'); return i === j && j.getBoundingClientRect().height === h; })()`));
  ok('without the other half it is no pair', await b.js(`review.large(review.items.get('N4'), 0), new Promise((r) => setTimeout(() => r(!document.querySelector('#states') && document.querySelectorAll('#views button').length === 2), 100))`));
  const old = await prints(); for (const p of items[2]!.pics as { pair?: string }[]) delete p.pair; build(); await open(); ok('how two pictures are shown is no change of the thing', (await prints()) === old);
}, () => b.close());
