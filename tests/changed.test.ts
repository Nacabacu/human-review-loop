// What happens to old answers when the page is built again. node tests/changed.test.ts
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chrome, nap } from '../skills/human-review-loop/scripts/chrome.ts';
import { ok, run, test, type } from './lib.ts';

let d = '';
const q = (id: string, b: string) => ({ id, name: 'Question ' + id, options: { A: 'One', B: b }, advice: 'A' }), thing = (id: string, text: string) => ({ id, name: 'Thing ' + id, text, tick: true }), b = await chrome();
const page = async (items: object[]) => { writeFileSync(join(d, 'content.json'), JSON.stringify({ project: 'T', parts: [{ id: 'p', name: 'P', items }] })); run('build.ts', join(d, 'content.json')); await b.go(join(d, 'human-review.html')); await nap(200); await b.js('review.open(review.data.parts[0])'); };
const say = (id: string, t: string) => b.js(`document.querySelector('#i-${id} .talk').click(); review.flush(); ` + type(`document.querySelector('#i-${id} .say textarea')`, t)), text = () => b.js<string>('review.answer().text');
await test(async (folder) => {
  d = folder;
  await page([q('D1', 'Two'), q('D2', 'Two'), thing('x', 'a'), thing('y', 'a'), thing('z', 'a')]);
  await b.js(`for (const id of ['D1','D2']) document.querySelector('#i-' + id + ' input').click(); document.querySelector('#i-z .good').click()`); await say('x', 'gone soon'); await say('y', 'too small'); await say('z', 'but bigger');
  let t = await text(); ok('both answers are there', /D1 → A[^]*D2 → A/.test(t)); ok('a comment beats a tick', /\[z\].*\(good apart from this\)/.test(t) && !/Looks good/.test(t));
  await page([q('D1', 'Three'), q('D2', 'Two'), thing('y', 'b'), thing('z', 'a')]); t = await text();
  ok('the changed question is open again', !/D1 → A/.test(t) && /not a yes: D1/.test(t)); ok('the other answer stays', /D2 → A/.test(t));
  ok('a comment on a thing that is gone is not lost', /no longer on the page:\n- \[x\] → gone soon/.test(t));
  ok('a comment from before the change is marked', /Written before the last change[^\n]*\n- \[y\][^\n]*\n[^\n]*too small/.test(t) && await b.js(`!!document.querySelector('#i-y .old')`)); ok('and the thing is open again', /not a yes: .*y/.test(t));
  await b.js(`document.querySelector('#i-y .old button').click()`); ok('it can be taken away', !/too small/.test(await text()) && !(await b.js(`!!document.querySelector('#i-y .old')`)));
  await say('y', 'good now?'); ok('a new comment is a normal one', /Please change:[^]*\[y\][^]*good now/.test(await text()) && !/Written before/.test(await text())); 
  writeFileSync(join(d, 'a.svg'), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 336"><rect width="240" height="336"/></svg>'); await page([{ ...thing('s', 'a'), pics: ['a.svg'] }]); await b.js(`review.large(review.items.get('s'), 0)`); await nap(150);
  ok('a drawing without a size of its own is large, and in proportion', await b.js(`(() => { const r = document.querySelector('#stage img').getBoundingClientRect(); return r.height > 300 && Math.abs(r.width / r.height - 240 / 336) < .02; })()`)); ok('no errors', !b.errors.length, b.errors);
}, () => b.close());
