// Flow charts of a document become maps, and texts stand under a picture of their screen. node tests/flows.test.ts
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { beside } from '../skills/human-review-loop/scripts/beside.ts';
import { chrome, nap } from '../skills/human-review-loop/scripts/chrome.ts';
import { charts } from '../skills/human-review-loop/scripts/mermaid.ts';
import { ok, run, script, test } from './lib.ts';
import { png } from './project.ts';

const DOC = `# Flows

## 1. Pay from a link (the short way)

The *most important* [one](x.md).

\`\`\`mermaid
flowchart TD
  %% a note
  subgraph Out["Outside"]
    A(["Open the link<br/>from a chat"]) --> B{"Does it work?"}
  end
  B -- "no" --> X["It says why"]
  B -- "yes" --> C["See the amount, the names and everything else that has to be known (all of it)"]:::big
  C -->|"Has a card"| D & E; D -.-> F((Done))
  E -. later .-> C
  E ==> F
  classDef big fill:#fff
\`\`\`

## 2. Send
\`\`\`mermaid
graph LR
  a-1[Write] --> b[Send]
\`\`\`
\`\`\`mermaid
sequenceDiagram
  A->>B: no map
\`\`\`
`;
const b = await chrome();
await test(async (d) => {
  const [pay, send, ...more] = charts(DOC), at = (k: string) => pay!.steps.find((s) => s.id === k)!;
  ok('two maps, named by their headings without the number', pay!.id === 'pay-from-a-link' && pay!.name === 'Pay from a link' && pay!.intro === 'The most important one.' && send!.id === 'send' && !more.length, JSON.stringify([pay, send, more]));
  ok('start, choice, step and end', ['A start', 'B choice', 'X end', 'C step', 'F end'].every((x) => at(x[0]!).kind === x.slice(2)) && pay!.steps.length === 7, JSON.stringify(pay!.steps));
  ok('the way that goes on is the first one, and labels are kept', JSON.stringify(at('B').next) === '[{"to":"C","label":"yes"},{"to":"X","label":"no"}]' && at('C').next.map((n) => n.to + n.label).join() === 'EHas a card,DHas a card' && at('E').next.some((n) => n.to === 'C' && n.label === 'later'), JSON.stringify([at('B'), at('C'), at('E')]));
  ok('a long name is cut, and said in full below', at('A').name === 'Open the link' && at('A').text === 'from a chat' && at('C').name.length <= 60 && at('C').text!.endsWith('(all of it)'), JSON.stringify([at('A'), at('C')]));

  const put = (f: string, x: string | Buffer) => { mkdirSync(dirname(join(d, f)), { recursive: true }); writeFileSync(join(d, f), x); }, page = join(d, 'review/content.json'), write = (parts: object[], x: object = {}) => put('review/content.json', JSON.stringify({ project: 'Pay', parts, ...x })), build = () => { const r = spawnSync('node', [script('build.ts'), page], { encoding: 'utf8' }); return r.stdout + r.stderr; };
  put('docs/flows.md', DOC); put('index.html', '<h1>Pay</h1>'); put('review/shots/phone/pay.png', png([1, 2, 3], { w: 40, h: 90 }));
  write([{ id: 'way', name: 'The way', flow: true, items: [{ id: 'W1', name: 'Pay', kind: 'end' }] }]); let out = run('missing.ts', page);
  ok('flows that are only drawn in a document are named', /flow: not all of it\n +docs\/flows\.md draws 2\./.test(out) && /"file": "\.\.\/docs\/flows\.md"/.test(out) && /1 of 1 steps have no picture/.test(out), out); ok('and by the builder', /project here: .*\bflows\b/.test(build()));
  const flows = { id: 'flows', name: 'Flows', flow: true, file: '../docs/flows.md', items: [{ id: 'pay-from-a-link-C', name: 'The amount', pics: ['shots/phone/pay.png'] }] };
  write([flows]); out = build(); ok('one part shows them all', /1 parts, 9 things, 1 files inside/.test(out) && !/WRONG|label|dead end/.test(out), out); ok('then nothing is asked for', !/^ +flow:/m.test(run('missing.ts', page)));
  write([{ ...flows, items: [{ id: 'pay-from-a-link-Q', pics: [] }] }]); ok('a step that is not there any more is an error', /WRONG: Flows: pay-from-a-link-Q is not a step in .* pay-from-a-link-A/.test(build()));
  write([{ id: 'all', name: 'All', sections: [{ ...flows, items: [] }, { id: 'own', name: 'Own', flow: true, items: [{ id: 'O1', name: 'x', kind: 'end' }] }] }]); ok('beside other maps, the ids begin with the section', /3 files|10 things/.test(build()) && readFileSync(join(d, 'review/human-review.html'), 'utf8').includes('"flows-pay-from-a-link-C"'));

  // texts under their screens
  const rows = ['Pay now', 'You owe {name} {amount}', '{n, plural, one {# bill} other {# bills}} left to pay', 'OK', 'Card refused', 'Pay'].map((t, n) => ({ id: 'T' + n, cells: ['key.' + n, t] }));
  const thai = beside([{ cells: ['หมึก'] }, { cells: ['กติกา'] }], [{ pic: 'a', words: ['ศาสตราจารย์หมึกหก', 'กติกา'] }]); ok('a short word inside a longer one is not the same word', thai.rest.length === 1 && thai.groups[0]!.rows.length === 1);
  const seen = beside(rows, [{ pic: 'a', words: ['Pay now', 'You owe Ann 20 dollars', 'BOOKED'] }, { pic: 'b', words: ['Pay now', '3 bills left to pay', 'OK'] }]);
  ok('each text once, names and numbers in it do not matter, short words only as a whole line', JSON.stringify([seen.groups.map((g) => g.screen.pic + g.rows.map((r) => r.id).join('')), seen.rest.map((r) => r.id)]) === '["bT0T2T3","aT1"],["T4","T5"]]'.replace(/^/, '['), JSON.stringify(seen));
  put('review/a.html', '<title>x</title><h1>Pay now</h1><p style="display:none">Card refused</p><p>You <b>owe</b> 5</p><input placeholder="Your name"><p style="margin-top:4000px">Far below</p>'); put('review/shots.json', JSON.stringify({ sizes: { phone: [300, 500] }, pages: [{ id: 'first-page', url: 'a.html', wait: 0 }] })); run('shots.ts', join(d, 'review/shots.json'));
  const words = JSON.parse(readFileSync(join(d, 'review/shots/words.json'), 'utf8')); const { at: spots, ...plain } = words[0]; ok('a screenshot comes with its words, without what is hidden or further down', words.length === 1 && JSON.stringify(plain) === '{"pic":"phone/first-page.png","name":"First page","words":["Pay now","You owe 5","Your name"]}', JSON.stringify(words));
  ok('and with the place of each', spots.length === 3 && spots.every((b: number[]) => b.length === 4 && b.every((x) => x >= 0 && x <= 100) && b[2]! > 0 && b[3]! > 0) && spots[0][1] < spots[1][1] && spots[1][1] + spots[1][3] < spots[2][1], JSON.stringify(spots));
  const table = { id: 'words', name: 'Words', cols: ['Where', 'English'], items: [...rows, ...Array.from({ length: 20 }, (_, n) => ({ id: 'R' + n, cells: ['x', `Rest ${n} of it`] })), { id: 'T9', cells: ['name', 'Your name'], head: 'Old heading' }] };
  write([table]); ok('texts without a screen are named', /words: not all of it\n +Words: no picture/.test(run('missing.ts', page))); write([{ ...table, seen: ['shots/words.json', 'other.json'] }]); out = build(); ok('the builder counts them', /3 of 27 texts stand under a picture of their screen/.test(out), out);
  await b.go('file://' + join(d, 'review/human-review.html') + '#words'); const heads = await b.js<string[]>(`[...document.querySelectorAll('.beside')].map((r) => r.querySelector('h3').innerText + ' ' + r.querySelectorAll('img').length + ' ' + [...r.querySelectorAll('[data-i]')].slice(0, 3).map((x) => x.dataset.i))`);
  ok('on the page, the picture stands with its texts, the rest at the end', JSON.stringify(heads) === '["First page 1 T0,T1,T9","Not on any picture yet 0 T2,T3,T4"]', JSON.stringify(heads));
  ok('it stands beside them, and above them on a phone', await b.js(`(() => { const [p, t] = [...document.querySelector('.beside').querySelectorAll('.shown, table')].map((x) => x.getBoundingClientRect()); return p.right <= t.left && Math.abs(p.top - t.top) < 20; })()`)); await b.size(390, 800, { mobile: true }); ok('and nothing is too wide', await b.js(`document.documentElement.scrollWidth <= innerWidth && document.querySelector('.beside table').getBoundingClientRect().top > document.querySelector('.beside .shown').getBoundingClientRect().bottom - 1`));

  // a text and its place on the picture light up together
  await b.size(1200, 800); const row = '#i-T1', frame = '.frame[data-of="T1"]', lit = () => b.js<string>(`JSON.stringify([...document.querySelectorAll('.lit')].map((x) => x.dataset.i || x.dataset.of).sort())`), over = async (q: string) => { const [x, y] = await b.js<number[]>(`(() => { const e = document.querySelector('${q}'); e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`); await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); await nap(80); };
  ok('every text on the picture has a frame with its number', await b.js(`[...document.querySelectorAll('.frame')].map((f) => f.dataset.of + f.innerText).join() === 'T01,T12,T93' && [...document.querySelectorAll('.no')].map((x) => x.innerText).join() === '1,2,3'`)); ok('nothing is lit before', (await lit()) === '[]');
  await over(row); ok('the mouse on a text lights up its place', (await lit()) === '["T1","T1"]', await lit()); await over('.frame[data-of="T9"]'); ok('and the mouse on the place its text', (await lit()) === '["T9","T9"]', await lit());
  await b.js(`document.querySelector('#i-T0 .talk').focus()`); ok('the keyboard does it too', (await lit()) === '["T0","T0"]', await lit()); await b.js(`document.querySelector('${frame}').click()`); ok('a click on a place goes to its text', (await lit()) === '["T1","T1"]' && await b.js(`document.activeElement.closest('tr').id === 'i-T1'`));
  write([{ ...table, items: table.items.map((x) => ({ ...x, tick: true })), seen: 'shots/words.json' }]); build(); await b.go('file://' + join(d, 'review/human-review.html') + '?3#words'); await b.js(`document.querySelector('#i-T0 .good').click()`); await b.js(`[...document.querySelectorAll('.chips button')].find((x) => x.innerText === 'Not looked at').click()`); await nap(150);
  ok('the picture stays when its first text is done', await b.js(`!document.querySelector('#i-T0') && document.querySelector('#i-T1').closest('.beside').querySelectorAll('.marked img').length === 1`));
  // written by hand, and on a long picture
  put('review/long.png', png([9, 9, 9], { w: 40, h: 400 })); const hand = (at: unknown) => write([{ id: 'w', name: 'Words', cols: ['Where', 'English'], items: [{ id: 'A1', cells: ['1. Top', 'One'], head: 'Long', pics: ['long.png'], at: [10, 2, 50, 3] }, { id: 'A2', cells: ['2. End', 'Two'], at }] }]);
  hand([[10, 90, 50, 3]]); ok('a place by hand is good', !/WRONG/.test(out = build()), out); await b.go('file://' + join(d, 'review/human-review.html') + '?2#w'); await nap(200); ok('a number that stands in the text already is not there twice', await b.js(`document.querySelector('#i-A1 td').innerText.replace(/\\s+/g, ' ').trim() === '1 Top'`));
  await over('#i-A2'); await nap(700); ok('a long picture moves to the place', await b.js(`(() => { const p = document.querySelector('.marked').getBoundingClientRect(), f = document.querySelector('.frame.lit').getBoundingClientRect(); return document.querySelector('.marked').scrollTop > 0 && f.top >= p.top && f.bottom <= p.bottom; })()`)); hand([10, 90, 50]); ok('a wrong place is named', /WRONG: Words \/ A2: "at" is where/.test(build())); ok('no errors', !b.errors.length, b.errors);
  write([{ ...table, seen: 'none.json' }]); ok('without the list the table stands as it was', /look at: Words: there is no none\.json/.test(build()));
}, () => b.close());
