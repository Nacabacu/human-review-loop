// What happens to old answers when the page is built again. node tests/changed.mjs
import { execFileSync } from 'node:child_process'; import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { chrome, nap } from '../skills/human-review-loop/scripts/chrome.mjs';
const d = mkdtempSync(join(tmpdir(), 'hr-')), build = new URL('../skills/human-review-loop/scripts/build.py', import.meta.url).pathname; let bad = 0; const ok = (t, g) => { if (!g) bad++; console.log(g ? 'ok  ' : 'FAIL', t); };
const q = (id, b) => ({ id, name: 'Question ' + id, options: { A: 'One', B: b }, advice: 'A' }), thing = (id, text) => ({ id, name: 'Thing ' + id, text, tick: true }), b = await chrome();
const page = async (items) => { writeFileSync(join(d, 'content.json'), JSON.stringify({ project: 'T', parts: [{ id: 'p', name: 'P', items }] })); execFileSync(process.env.PY || 'python3', [build, join(d, 'content.json')]); await b.go(join(d, 'human-review.html')); await nap(200); await b.js('review.open(review.data.parts[0])'); };
const say = (id, t) => b.js(`(() => { const a = document.getElementById('i-${id}'); a.querySelector('.talk').click(); const x = a.querySelector('.say textarea'); x.value = '${t}'; x.oninput(); })()`), text = () => b.js('review.answer().text');
try {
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
  ok('a drawing without a size of its own is large, and in proportion', await b.js(`(() => { const r = document.querySelector('#stage img').getBoundingClientRect(); return r.height > 300 && Math.abs(r.width / r.height - 240 / 336) < .02; })()`)); ok('no errors', !b.errors.length);
} catch (e) { bad++; console.log('FAIL', e.message); } finally { await b.close(); rmSync(d, { recursive: true, force: true }); }
process.exit(bad ? 1 : 0);
