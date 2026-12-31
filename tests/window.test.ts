// The large view: only Close and Esc end it, what was written is seen in it, and nothing moves under the hand. node tests/window.test.ts
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chrome, nap } from '../skills/human-review-loop/scripts/chrome.ts';
import { ok, run, test, type } from './lib.ts';
import { png } from './project.ts';

const b = await chrome();
await test(async (d) => {
  const art = (name: string, n: number, w: number, h: number) => { writeFileSync(join(d, name), png([n, 90, 160], { w, h })); return name; };
  const items = [{ id: 'N1', name: 'Cart and list', tick: true, pics: ['Cart', 'List'].flatMap((x, n) => [{ label: 'Before: ' + x, src: art(`b${n}.png`, 10 + n, 600, 300) }, { label: 'After: ' + x, src: art(`a${n}.png`, 90 + n, 600, 300) }]) },
    { id: 'N2', name: 'A small one', tick: true, pics: [{ label: 'Icon', src: art('i.png', 40, 60, 40) }] }, { id: 'N3', name: 'A tall one', tick: true, pics: [{ label: 'Page', src: art('t.png', 50, 400, 1400) }] },
    { id: 'N4', name: 'Large pixel art', pics: [{ label: 'Before', src: art('x1.png', 60, 1206, 1860), pixel: true }, { label: 'After', src: art('x2.png', 70, 1206, 1860), pixel: true }] }, { id: 'N5', name: 'Two shapes', pics: [{ label: 'Before', src: art('y1.png', 60, 1300, 700) }, { label: 'After', src: art('y2.png', 70, 1300, 1900) }] }];
  writeFileSync(join(d, 'content.json'), JSON.stringify({ project: 'T', parts: [{ id: 'p', name: 'P', items }] })); run('build.ts', join(d, 'content.json'));
  const click = async (x: number, y: number, x2 = x, y2 = y) => { await b.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); if (x2 !== x || y2 !== y) await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x2, y: y2, button: 'left' }); await b.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x2, y: y2, button: 'left', clickCount: 1 }); await nap(15); };
  const isOpen = (id: string) => b.js<boolean>(`document.getElementById('${id}').open`), text = () => b.js<string>('review.flush(), review.answer().text'), show = async (id: string, n = 0) => { await b.js(`review.large(review.items.get('${id}'), ${n})`); await nap(60); };
  // every place that is no button and no picture, inside the window and around it
  const empty = (id: string) => b.js<number[][]>(`(() => { const r = document.getElementById('${id}').getBoundingClientRect(), l = []; for (let x = 6; x < innerWidth; x += 92) for (let y = 5; y < innerHeight; y += 23) { const e = document.elementFromPoint(x, y), inside = x > r.left && x < r.right && y > r.top && y < r.bottom; if (!e?.closest('button, #stage, textarea, summary')) l.push([x, y, +inside]); } return l; })()`);
  for (const [w, h, mobile] of [[1280, 800, false], [390, 844, true]] as const) {
    await b.size(w, h, { mobile }); await b.go(join(d, 'human-review.html')); await nap(200); await b.js('localStorage.clear(), review.open(review.data.parts[0])'); await show('N1', 1);
    const l = await empty('big'); let closed = ''; for (const [x, y] of l) { await click(x!, y!); if (!(await isOpen('big'))) { closed = `${x}, ${y}`; break; } } ok(`${w}: ${l.length} clicks beside the buttons leave it open`, l.length > 40 && !closed, closed);
    // what was written: seen on the button of its picture, there again after closing, and in the answer
    await b.js(`document.querySelector('#stage img').click()`); await b.js(type(`document.querySelector('#pins textarea')`, 'the bar is too low')); await show('N1', 3); ok(`${w}: a comment is counted on the button of its picture`, await b.js(`[...document.querySelectorAll('#views button')].map((x) => x.querySelector('.notes')?.textContent || 0).join()`) === '1,0');
    await b.js(`document.querySelector('#shut').click()`); ok(`${w}: Close closes`, !(await isOpen('big'))); await show('N1', 1); ok(`${w}: and the comment is there again`, (await b.js(`document.querySelector('#pins textarea').value`)) === 'the bar is too low' && (await text()).includes('the bar is too low'));
    const at = (q: string) => b.js<string>(`(() => { const r = document.querySelector('${q}').getBoundingClientRect(); return [r.top, r.bottom].map(Math.round).join(); })()`), where: string[] = [];
    for (const id of ['N2', 'N3']) { await show(id); where.push(await at('#fine') + ' ' + await at('#shut')); await b.js(`document.querySelector('#big').scrollTop = 9999`); await nap(40); where.push(await at('#fine') + ' ' + await at('#shut')); } ok(`${w}: the buttons are at the same place for every thing, also far down`, new Set(where).size === 1, where);
    await b.js(`document.querySelector('#shut').click()`);
  }
  // "Not right" opens a box to write in. It measures itself, so without a width of its own it shrinks to nothing, one letter in each line
  for (const [w, h, mobile] of [[1280, 800, false], [700, 800, false], [390, 844, true]] as const) { await b.size(w, h, { mobile }); await b.go(join(d, 'human-review.html')); await nap(200); await b.js('localStorage.clear()'); await show('N2'); await b.js(`document.querySelector('#bad').click()`); await nap(100);
    const [box, words, high] = await b.js<number[]>(`(() => { const a = document.querySelector('#answerbox'), p = a.querySelector('p').getBoundingClientRect(); return [a.clientWidth, p.width, p.height].map(Math.round); })()`), room = Math.min(760, w * .8); ok(`${w}: the box for a comment is as wide as there is room`, box! >= room && words! >= room && high! < 60, [box, words, high]); await b.js(`document.querySelector('#answerbox .cancel').click(), document.querySelector('#shut').click()`); }
  // a picture keeps its shape: also pixel art larger than the screen, a pair of two shapes, and after the window was made smaller
  const shape = () => b.js<number>(`(() => { const i = document.querySelector('#stage img'), r = i.getBoundingClientRect(); return Math.round(r.width / r.height * i.naturalHeight / i.naturalWidth * 100) / 100; })()`);
  for (const [w, h, mobile] of [[1280, 800, false], [900, 500, false], [390, 844, true]] as const) { await b.size(w, h, { mobile }); await b.go(join(d, 'human-review.html')); await nap(200); const all: string[] = [];
    for (const [id, k] of [['N1', 0], ['N2', 0], ['N3', 0], ['N4', 0], ['N4', 1], ['N5', 0], ['N5', 1]] as const) { await show(id, k); const one = await shape(); await b.size(w, Math.round(h * .7), { mobile }); await nap(60); const two = await shape(); await b.size(w, h, { mobile }); if (Math.abs(one - 1) > .02 || Math.abs(two - 1) > .02) all.push(`${id} ${k}: ${one}, ${two}`); }
    ok(`${w} by ${h}: no picture is pulled out of shape`, !all.length, all); }
  // the sheet with all answers closes beside it, not in its gaps, and not when a text is marked and the mouse ends outside
  await b.size(1280, 800); await nap(100); await b.js(`document.querySelector('#sheet').showModal()`); await nap(100); const l = await empty('sheet'), out = l.find((p) => !p[2])!; let closed = ''; for (const [x, y] of l.filter((p) => p[2])) { await click(x!, y!); if (!(await isOpen('sheet'))) { closed = `${x}, ${y}`; break; } } ok('the sheet stays open too', l.some((p) => p[2]) && !closed, closed);
  const [x, y] = l.find((p) => p[2])!; await click(x!, y!, out[0], out[1]); ok('also when the mouse ends outside', await isOpen('sheet')); await click(out[0]!, out[1]!); ok('and closes with a click beside it', !(await isOpen('sheet')));
}, () => b.close());
