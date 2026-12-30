// The loop as the person sees it: answer, build again, accept one thing and send one back. node tests/rounds.test.ts
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chrome, nap } from '../skills/human-review-loop/scripts/chrome.ts';
import { ok, run, test, type } from './lib.ts';

let d = '';
const go = (n: string, ...a: string[]) => run(n, join(d, 'content.json'), ...a), thing = (id: string, text: string) => ({ id, name: 'Thing ' + id, text, tick: true }), b = await chrome();
const page = async (parts: object[]) => { writeFileSync(join(d, 'content.json'), JSON.stringify({ project: 'T', parts })); go('build.ts'); await b.go(join(d, 'human-review.html')); await nap(200); };
const list = (...items: object[]) => ({ id: 'p', name: 'P', items }), rows = (v: string) => ({ id: 't', name: 'Rules', cols: ['Rule', 'Now'], items: [{ id: 'r1', cells: ['Lives', v], tick: true }, { id: 'r2', cells: ['Hops', '6'] }] });
const press = (id: string, q: string) => b.js(`review.visit(review.items.get('${id}')); document.querySelector('#i-${id} ${q}').click()`), say = async (id: string, t: string) => { await press(id, '.talk'); await b.js(type(`document.querySelector('#i-${id} .say textarea')`, t)); };
const text = () => b.js('review.answer().text'), send = async () => { writeFileSync(join(d, 'a.txt'), await text()); const o = go('answer.ts', join(d, 'a.txt')); await b.js(`document.getElementById('clear').click(); document.querySelector('#sure [value=yes]').click()`); await nap(50); return o; };
const see = (q: string) => b.js(`document.querySelector(${JSON.stringify(q)})?.textContent || ''`), here = () => b.js(`document.querySelector('#where').textContent + ' ' + (document.querySelector('.here')?.dataset.i || '')`);
await test(async (folder) => {
  d = folder;
  const D1 = { id: 'D1', name: 'Which?', options: { A: 'One', B: 'Two' }, advice: 'A' };
  await page([list(D1, thing('x', 'a'), thing('y', 'a'), thing('z', 'a')), rows('3')]);
  ok('a first page has no round on it', !(await see('.news')) && (await b.js('review.data.parts.length')) === 2);
  await press('D1', '.pick input'); await press('x', '.good'); await press('y', '.good'); await press('r1', '.good'); await say('z', 'line one\n\nPlease change:\nline three');
  await b.js('review.open(); ' + type(`document.getElementById('any')`, 'Looks good, P (1 of 1): z'));
  let o = await send(); ok('the text is read back as it was written', /3 asked for, 3 approved/.test(o) && !/could not place/.test(o), o);
  go('answer.ts', '--did', 'z', 'Longer now', '--did', 'D1', 'It is one', '--see', 'D1', 'z', '--not-done', 'any-1', 'I did not understand this');
  await page([list(thing('x', 'CHANGED'), thing('y', 'a'), thing('z', 'b')), rows('5')]);
  ok('the news says what happened', /3 things: 2 done, 1 not done\. 2 things you approved have changed since\. 1 thing you approved is unchanged/.test(await b.js('review.data.news')));
  ok('the start says what waits, by what there is to do', /^I could not do 1 of the things you asked for\. It comes first\. 5 things wait for you\.$/.test(await see('.lead')) && /^3things you asked forAbout the whole project, Which\?, Thing z 2things you had approved, and they have changedThing x, Lives$/.test((await b.js(`[...document.querySelectorAll('.wait button')].map((x) => x.innerText.replace(/\\n|›/g, '')).join(' ')`)).trim()), await b.js(`document.querySelector('.wait').innerText`));
  await b.js(`document.getElementById('next').click()`); ok('Next goes to what could not be done first', (await here()) === 'Done for you any-1', await here()); await b.js(`review.open(review.turns.find((p) => p.turn === 'changed')); document.getElementById('next').click()`); ok('and on a page to what is open there', (await here()) === 'Changed again x', await here());
  ok('with the old words', /Changed since your yes: text\.\s*Nobody has said why\. It may be a mistake\.\s*It wasa/.test(await see('#i-x .news'))); ok('a row of a table can be read there', /NowText|Now5/.test(await see('#i-r1 .facts')) && /It was3/.test(await see('#i-r1 .news')));
  await b.js(`review.open(review.turns.find((p) => p.turn === 'done'))`);
  ok('what was asked and what was done stand together', /You saidline one\s+Please change:\s+line three\s*I didLonger now/.test(await see('#i-z .news'))); ok('a thing that was not done has its own button', (await see('#i-any-1 .good')) === 'Fine, leave it' && (await see('#i-z .talk')) === 'Still not right');
  await b.js(`review.open(review.turns.find((p) => p.turn === 'changed')); document.querySelector('#i-x .good').click(); review.flush(); document.getElementById('next').click()`); ok('then to the next one', (await here()) === 'Changed again r1', await here());
  await b.js(`review.open(review.data.parts.find((p) => p.id === 'p'))`); ok('what is approved and unchanged is folded away, but counted', !(await see('#i-y')) && /1 approved by you and unchanged/.test(await see('#main'))); await b.js(`document.querySelector('.unfold').click()`); ok('and can be shown', /Your yes/.test(await see('#i-y')));
  await b.js(`document.querySelector('#i-y .talk').click()`); await press('r1', '.good'); await press('D1', '.good'); await press('any-1', '.good'); await say('z', 'still short');
  const t = await text(); ok('the text says that it is asked again', /\[z\] P: Thing z \(still not right, asked in round 1\)/.test(t)); ok('and names its round and page', /\(round 2, page [0-9a-f]{6} of /.test(t));
  o = await send(); ok('the second answer is kept', /Round 2 is saved: 1 asked for, 4 approved/.test(o)); go('answer.ts', '--did', 'z', 'Much longer');
  await page([list(thing('x', 'CHANGED'), thing('y', 'a'), thing('z', 'c')), rows('5')]); ok('only the open thing is left', (await b.js(`review.data.parts[0].sections[0].refs.join()`)) === 'z'); await b.js('review.open(review.data.parts[0])'); ok('the last comment comes first', /^\s*You saidstill short\s*I didMuch longer/.test(await see('#i-z .news')), await see('#i-z .news')); ok('and the rounds before are one press away', /^Earlier: 1 round\s*Round 1, you saidline one\s+Please change:\s+line three\s*I didLonger now/.test(await see('#i-z .earlier')) && !(await b.js(`document.querySelector('#i-z .earlier').open`)), await see('#i-z .earlier'));
  await press('z', '.good'); await send(); await page([list(thing('x', 'CHANGED'), thing('y', 'a'), thing('z', 'c')), rows('5')]); ok('at the end nothing waits', (await b.js(`review.data.parts[0].id`)) === 'p' && /4 things you approved are unchanged/.test(await b.js('review.data.news')) && /Nothing is left/.test(await see('.lead')) && (await b.js(`!document.getElementById('next')`)));
  ok('no errors', !b.errors.length, b.errors);
}, () => b.close());
