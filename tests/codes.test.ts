// Codes in texts say what they stand for, and the old and new state of a picture stand together. node tests/codes.test.ts
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chrome, nap } from '../skills/human-review-loop/scripts/chrome.ts';
import { ok, run, test, type } from './lib.ts';
import { png } from './project.ts';

const b = await chrome();
await test(async (d) => {
  const go = (n: string, ...a: string[]) => run(n, join(d, 'content.json'), ...a), art = (name: string, n: number, w = 60, h = 30) => writeFileSync(join(d, name), png([n, 90, 160], { w, h }));
  const D1 = { id: 'D1', name: 'Who asks for a goal?', text: 'Now nobody does.', options: { A: 'A friend', B: 'A line' }, advice: 'A' };
  const N1 = { id: 'N1', name: 'Goals', tick: true, text: 'You decided this in D1. It uses N2, not N9, an A4 page or N1. The crab and page-1.png stay.', pics: [{ label: 'Before', src: 'old.png' }, { label: 'The line', src: 'a.png' }, { label: 'Mom', src: 'm.png' }] };
  const N2 = { id: 'N2', name: 'The face', md: 'Drawn **new** for N1, as `N1` said, not for K7.', tick: true, pics: ['m.png'] }, crab = { id: 'crab', name: 'Crab', text: 'Walks.' };
  let past: object[] = []; const write = (items: object[]) => writeFileSync(join(d, 'content.json'), JSON.stringify({ project: 'T', past, parts: [{ id: 'p', name: 'P', items }] })), refused = (...items: object[]): string => { write(items); try { go('build.ts'); return ''; } catch (e) { return String((e as { stdout?: string }).stdout); } };
  const page = async (...items: object[]) => { write(items); const o = go('build.ts'); await b.go(join(d, 'human-review.html')); await nap(200); return o; };
  const texts = (q: string): Promise<string[]> => b.js(`[...document.querySelectorAll(${JSON.stringify(q)})].map((x) => x.textContent.trim())`), press = (q: string) => b.js(`document.querySelector(${JSON.stringify(q)}).click(); review.flush()`);
  const answer = async (body: string) => { writeFileSync(join(d, 'a.txt'), `T: my review\n(round 1, page ${await b.js('review.data.code')} of 1 May 2026, 10:00)\n\n${body}`); go('answer.ts', join(d, 'a.txt')); };
  art('old.png', 10); art('a.png', 60); art('m.png', 120);

  let o = refused(D1, N1, N2, crab); ok('nobody has to guess what a code was: the page is not built', /WRONG: nobody can know what these codes are.*N1 \(N9\)\. /.test(o) && !/K7|A4/.test(o.split('WRONG')[1]!), o);
  past = [{ id: 'N9' }]; ok('and "past" must say it', /past N9: say in "name" what it was/.test(refused(D1, N1, N2, crab)));
  past = [{ id: 'N9', name: 'How fast is the crab?', answer: 'Slow', when: 'May', later: 'he runs now, see N2', pic: 'old.png' }]; o = await page(D1, N1, N2, crab); await b.js(`review.open(review.data.parts[0])`);
  ok('a code has the name of its thing', JSON.stringify(await texts('#i-N1 > p .ref')) === '["Who asks for a goal?","The face","How fast is the crab?"]', await texts('#i-N1 > p .ref'));
  ok('the sentence stays whole', (await texts('#i-N1 > p'))[0]!.startsWith('You decided this in Who asks for a goal?. It uses The face, not How fast is the crab?, an A4 page or N1. The crab and page-1.png stay.'), await texts('#i-N1 > p'));
  ok('what may be no code at all is only named', /codes in texts that are not on this page: N1 \(A4\); N2 \(K7\)/.test(o), o);
  ok('also in a text with Markdown, but not in code', JSON.stringify(await texts('#i-N2 .doc .ref')) === '["Goals"]' && (await texts('#i-N2 .doc'))[0] === 'Drawn new for Goals, as N1 said, not for K7.', await texts('#i-N2 .doc'));
  await page(D1, { ...N2, md: '| Goal | New |\n|---|---|\n| Start | #N1, #D1 (3) and C#D1 |' }, N1, crab); await b.js(`review.open(review.data.parts[0])`);
  ok('a # before it is no hindrance', JSON.stringify(await texts('#i-N2 td:last-child')) === '["Goals, Who asks for a goal? (3) and C#D1"]', await texts('#i-N2 td')); await page(D1, N1, N2, crab); await b.js(`review.open(review.data.parts[0])`);
  await press('#i-N2 .ref'); ok('with the same card', /N1 P\s*Goals/.test((await texts('#peek'))[0]!)); await b.js(`document.querySelector('#peek').hidePopover()`); await nap(80);
  await press('#i-N1 .ref'); ok('a click says what it is, on the spot', (await b.js(`document.querySelector('#peek').matches(':popover-open')`)) && /D1 P\s*Who asks for a goal\?\s*Now nobody does\./.test((await texts('#peek'))[0]!), await texts('#peek'));
  await b.js(`document.querySelector('#peek').hidePopover()`); await nap(80); ok('and it closes', !(await texts('#peek'))[0]);
  await press('#i-N1 .ref'); await press('#peek .acts button'); ok('or it leads there', (await b.js(`document.querySelector('.here')?.dataset.i`)) === 'D1' && !(await b.js(`document.querySelector('#peek').matches(':popover-open')`)));
  ok('and one press leads back', (await texts('#return'))[0] === '← Back to Goals'); await press('#return'); ok('to the place where it was', (await b.js(`document.querySelector('.here')?.dataset.i`)) === 'N1' && !(await texts('#return')).length);
  await press('#i-N1 .ref:nth-of-type(3)'); ok('what is no longer on the page is explained too', /N9 No longer on the page\. May\s*How fast is the crab\?\s*Changed later: he runs now, see The face\s*Your answer\s*Slow/.test((await texts('#peek'))[0]!) && (await b.js(`document.querySelectorAll('#peek img').length`)) === 1 && JSON.stringify(await texts('#peek .acts button')) === '["Close"]', await texts('#peek')); await b.js(`document.querySelector('#peek').hidePopover()`); await nap(80);

  await answer('Decided:\n- D1 → A: A friend (Who asks for a goal?)\n\nPlease change:\n1. [N1] P: Goals\n   → the faces are cut off\n2. [N2] P: The face\n   → bigger\n');
  go('answer.ts', '--did', 'D1', 'See N1', '--did', 'N1', 'Whole now, as in N2', '--did', 'N2', 'Bigger'); art('a.png', 200); art('m.png', 250, 70, 34);
  o = await page(N1, N2, crab); await b.js(`review.open(review.data.parts[0])`);
  ok('each picture stands beside its old state', JSON.stringify(await texts('#i-N1 .pair h4')) === '["The line","Mom"]' && JSON.stringify(await texts('#i-N1 .pair .tag')) === '["When you wrote this","Now","When you wrote this","Now"]', await texts('#i-N1 .pair'));
  ok('one pair needs no name', !(await texts('#i-N2 .pair h4')).length && JSON.stringify(await texts('#i-N2 .tag')) === '["When you wrote this","Now"]');
  ok('both start at the same height', await b.js(`[...document.querySelectorAll('.pair')].every((x) => new Set([...x.querySelectorAll('.pic')].map((p) => Math.round(p.getBoundingClientRect().top))).size === 1)`));
  ok('other pictures are folded away, and counted', JSON.stringify(await texts('#i-N1 .more .pics button')) === '["Before"]' && (await texts('#i-N1 .more summary'))[0] === 'More about this1 more picture', await texts('#i-N1 .more')); ok('codes work in what was done', JSON.stringify(await texts('#i-N1 .news .ref')) === '["The face"]', await texts('#i-N1 .news .ref'));
  await press('#i-N1 .pair:nth-child(2) .now'); ok('a click shows exactly that picture', (await b.js(`document.querySelector('#stage img').alt`)) === 'Goals, Mom: now' && JSON.stringify(await texts('#views button')) === '["The line","Mom","Before"]' && JSON.stringify(await texts('#big [aria-pressed=true]')) === '["Mom","Now"]', await texts('#big button'));
  await press('#states button'); ok('one button changes between old and now', (await b.js(`document.querySelector('#stage img').alt`)) === 'Goals, Mom: When you wrote this'); await press('#views button'); ok('and stays there for the next picture', (await b.js(`document.querySelector('#stage img').alt`)) === 'Goals, The line: When you wrote this'); await press('#views button:nth-child(2)'); await press('#states button:last-child');
  await b.js(`(() => { const r = document.querySelector('#stage img').getBoundingClientRect(); document.querySelector('#stage img').dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 })); })()`); await nap(50);
  await b.js(type(`document.querySelector('#pins textarea')`, 'still cut')); ok('and the answer names it', /of "Mom: now": still cut/.test(await b.js('review.answer().text')), await b.js('review.answer().text')); await press('#shut');

  await b.js(`review.visit(review.items.get('D1')); document.querySelector('#i-D1 .good')?.click()`); await answer('Looks good, Look here first (1 of 1): D1\n'); await page(N1, N2, crab); await b.js(`review.open(review.data.parts.find((p) => p.id === 'p'))`);
  await press('#i-N1 > p .ref'); ok('an answered question still says what was decided', /D1 Decisions\s*Who asks for a goal\?\s*Your answer\s*A friend/.test((await texts('#peek'))[0]!), await texts('#peek'));
  await press('#peek .acts button'); ok('and the list of decisions shows its code', (await texts('#i-decided-D1 .code'))[0] === 'D1');
  ok('no errors', !b.errors.length, b.errors);
}, () => b.close());
