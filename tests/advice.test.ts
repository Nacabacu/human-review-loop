// One press takes the advice for every question that is still open. node tests/advice.test.ts
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chrome, nap } from '../skills/human-review-loop/scripts/chrome.ts';
import { ok, run, test, type } from './lib.ts';

const b = await chrome(), q = (id: string, more: object = {}) => ({ id, name: 'Question ' + id, options: { A: 'One', B: 'Two' }, advice: 'B', ...more });
const see = () => b.js<string>(`document.querySelector('.rest')?.innerText.replace(/\\s+/g, ' ').trim() || ''`), text = () => b.js<string>('review.answer().text');
const press = async (words: string) => { await b.js(`[...document.querySelectorAll('.rest button')].find((x) => x.textContent.includes(${JSON.stringify(words)})).click()`); await nap(80); };

await test(async (d) => {
  const file = join(d, 'content.json'); writeFileSync(file, JSON.stringify({ project: 'T', parts: [
    { id: 'p', name: 'P', items: [q('D1'), q('D2'), q('D3'), q('D4', { advice: undefined }), q('D5'), { id: 'x', name: 'X', tick: true }] }, { id: 'o', name: 'O', items: [q('E1'), q('E2')] }, { id: 'l', name: 'L', items: [q('F1')] }] }));
  run('build.ts', file); await b.go(join(d, 'human-review.html')); await nap(200); await b.js('review.open(review.data.parts[0])');
  ok('it says for how many', /for the 4 questions not answered here/.test(await see()), await see());
  await b.js(`document.querySelector('#i-D1 input[value=A]').click(); document.querySelector('#i-D2 .talk').click(); review.flush(); ` + type(`document.querySelector('#i-D2 .say textarea')`, 'neither'));
  ok('not for one that has an answer or a comment', /for the 2 questions/.test(await see()), await see()); await press('Take my advice'); let t = await text();
  ok('the open ones get the advice', /D3 → B/.test(t) && /D5 → B/.test(t), t); ok('an answer stays', /D1 → A/.test(t)); ok('a comment stays without a choice', !/D2 →/.test(t) && /neither/.test(t), t);
  ok('one without advice stays open', !/D4 →/.test(t)); ok('a thing to tick is not ticked', !/Looks good/.test(t)); ok('other parts are left alone', !/E1 →|F1 →/.test(t));
  ok('it says what it did', /taken for 2 questions\. Undo$/.test(await see()), await see()); ok('the keyboard goes on with Undo', await b.js(`document.activeElement.textContent === 'Undo'`));
  await b.js(`document.querySelector('#i-D5 input[value=A]').click()`); await press('Undo'); t = await text(); ok('Undo takes away only what it took', !/D3 →/.test(t) && /D5 → A/.test(t) && /D1 → A/.test(t), t);
  await b.js('review.open(review.data.parts[1])'); await nap(80); ok('each part has its own', /for the 2 questions/.test(await see()), await see()); await b.js('review.open(review.data.parts[2])'); await nap(80); ok('not for a single question', (await see()) === '', await see());
  ok('no errors', !b.errors.length, b.errors);
}, () => b.close());
