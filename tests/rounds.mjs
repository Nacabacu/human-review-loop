// The loop as the person sees it: answer, build again, accept one thing and send one back. node tests/rounds.mjs
import { execFileSync } from 'node:child_process'; import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { chrome, nap } from '../skills/human-review-loop/scripts/chrome.mjs';
const d = mkdtempSync(join(tmpdir(), 'hr-')), at = (n) => new URL('../skills/human-review-loop/scripts/' + n, import.meta.url).pathname, py = process.env.PY || 'python3', content = join(d, 'content.json'); let bad = 0; const ok = (t, g) => { if (!g) bad++; console.log(g ? 'ok  ' : 'FAIL', t); };
const run = (n, ...a) => execFileSync(py, [at(n), content, ...a], { encoding: 'utf8' }), thing = (id, text) => ({ id, name: 'Thing ' + id, text, tick: true }), b = await chrome();
const page = async (parts) => { writeFileSync(content, JSON.stringify({ project: 'T', parts })); run('build.py'); await b.go(join(d, 'human-review.html')); await nap(200); };
const list = (...items) => ({ id: 'p', name: 'P', items }), rows = (v) => ({ id: 't', name: 'Rules', cols: ['Rule', 'Now'], items: [{ id: 'r1', cells: ['Lives', v], tick: true }, { id: 'r2', cells: ['Hops', '6'] }] });
const press = (id, q) => b.js(`review.visit(review.items.get('${id}')); document.querySelector('#i-${id} ${q}').click()`), say = async (id, t) => { await press(id, '.talk'); await b.js(`(() => { const x = document.querySelector('#i-${id} .say textarea'); x.value = ${JSON.stringify(t)}; x.oninput(); })()`); };
const text = () => b.js('review.answer().text'), send = async () => { writeFileSync(join(d, 'a.txt'), await text()); const o = run('answer.py', join(d, 'a.txt')); await b.js(`document.getElementById('clear').click(); document.querySelector('#sure [value=yes]').click()`); await nap(50); return o; };
const see = (q) => b.js(`document.querySelector(${JSON.stringify(q)})?.textContent || ''`), here = () => b.js(`document.querySelector('#where').textContent + ' ' + (document.querySelector('.here')?.dataset.i || '')`);
try {
  const D1 = { id: 'D1', name: 'Which?', options: { A: 'One', B: 'Two' }, advice: 'A' };
  await page([list(D1, thing('x', 'a'), thing('y', 'a'), thing('z', 'a')), rows('3')]);
  ok('a first page has no round on it', !(await see('.news')) && (await b.js('review.data.parts.length')) === 2);
  await press('D1', '.pick input'); await press('x', '.good'); await press('y', '.good'); await press('r1', '.good'); await say('z', 'line one\n\nPlease change:\nline three');
  await b.js(`review.open(); (() => { const x = document.getElementById('any'); x.value = 'Looks good, P (1 of 1): z'; x.oninput(); })()`);
  let o = await send(); ok('the text is read back as it was written', /3 asked for, 3 approved/.test(o) && !/could not place/.test(o));
  run('answer.py', '--did', 'z', 'Longer now', '--did', 'D1', 'It is one', '--see', 'D1', 'z', '--not-done', 'any-1', 'I did not understand this');
  await page([list(thing('x', 'CHANGED'), thing('y', 'a'), thing('z', 'b')), rows('5')]);
  ok('the start says what happened', /Round 2\..*3 things: 2 done, 1 not done\. 2 things you approved have changed since\. 1 thing you approved is unchanged/.test(await see('.news')));
  await b.js(`document.getElementById('next').click()`); ok('Next goes to what was approved and has changed', (await here()) === 'Look here first x');
  ok('with the old words', /You approved this in round 1\. It has changed since: text\.It wasa/.test(await see('#i-x .news'))); ok('a row of a table can be read there', /NowText|Now5/.test(await see('#i-r1 .facts')) && /It was3/.test(await see('#i-r1 .news')));
  ok('what was asked and what was done stand together', /You saidline one\s+Please change:\s+line threeI didLonger now/.test(await see('#i-z .news'))); ok('a thing that was not done has its own button', (await see('#i-any-1 .good')) === 'Fine, leave it' && (await see('#i-z .talk')) === 'Still not right');
  await b.js(`document.querySelector('#i-x .good').click(); document.getElementById('next').click()`); ok('then to the next one', (await here()) === 'Look here first r1');
  await b.js(`review.open(review.data.parts.find((p) => p.id === 'p'))`); ok('what is approved and unchanged is folded away, but counted', !(await see('#i-y')) && /1 approved by you and unchanged/.test(await see('#main'))); await b.js(`document.querySelector('.unfold').click()`); ok('and can be shown', /Your yes/.test(await see('#i-y')));
  await b.js(`document.querySelector('#i-y .talk').click()`); await press('r1', '.good'); await press('D1', '.good'); await press('any-1', '.good'); await say('z', 'still short');
  const t = await text(); ok('the text says that it is asked again', /\[z\] P: Thing z \(still not right, asked in round 1\)/.test(t)); ok('and names its round and page', /\(round 2, page [0-9a-f]{6} of /.test(t));
  o = await send(); ok('the second answer is kept', /Round 2 is saved: 1 asked for, 4 approved/.test(o)); run('answer.py', '--did', 'z', 'Much longer');
  await page([list(thing('x', 'CHANGED'), thing('y', 'a'), thing('z', 'c')), rows('5')]); ok('only the open thing is left', (await b.js(`review.data.parts[0].sections[0].refs.join()`)) === 'z'); await b.js('review.open(review.data.parts[0])'); ok('with everything that was said about it', /round 1.*Longer now.*round 2.*still short.*Much longer/s.test(await see('#i-z .news')));
  await press('z', '.good'); await send(); await page([list(thing('x', 'CHANGED'), thing('y', 'a'), thing('z', 'c')), rows('5')]); ok('at the end nothing waits', (await b.js(`review.data.parts[0].id`)) === 'p' && /4 things you approved are unchanged/.test(await see('.news')) && (await b.js(`document.getElementById('next').hidden`)));
  ok('no errors', !b.errors.length); if (b.errors.length) console.log(b.errors);
} catch (e) { bad++; console.log('FAIL', e.message); } finally { await b.close(); rmSync(d, { recursive: true, force: true }); }
process.exit(bad ? 1 : 0);
