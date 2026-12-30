// Answers a review page the way a person does, by its own buttons, and prints the text of "Copy all".
//   node answer.ts page.html '{"pick": {"D1": "B"}, "good": ["P1"], "say": {"P2": "too dark"}, "at": {"P3": [56, 63, "too near"]}, "any": "about everything"}'
import { chrome, nap } from '../skills/human-review-loop/scripts/chrome.ts';
const [page = '', what = '{}'] = process.argv.slice(2), a: { pick?: Record<string, string>; good?: string[]; say?: Record<string, string>; at?: Record<string, [number, number, string]>; any?: string } = JSON.parse(what), b = await chrome(), q = JSON.stringify;
const press = (id: string, css: string) => b.js(`(() => { review.visit(review.items.get(${q(id)})); const x = document.getElementById('i-' + ${q(id)})?.querySelector(${q(css)}); if (!x) throw new Error('nothing to press at ' + ${q(id)}); x.click(); review.flush(); })()`);
const write = (css: string, t: string) => b.js(`(() => { const x = document.querySelector(${q(css)}); x.value = ${q(t)}; x.dispatchEvent(new Event('input', { bubbles: true })); review.flush(); })()`);
try {
  await b.size(1280, 900); await b.go(page); await nap(200);
  for (const [id, o] of Object.entries(a.pick || {})) await press(id, `.pick input[value="${o}"]`);
  for (const id of a.good || []) if (await b.js(`(() => { review.visit(review.items.get(${q(id)})); return !!document.getElementById('i-' + ${q(id)})?.querySelector('.good'); })()`)) await press(id, '.good'); else { await press(id, '.zoom'); await b.js(`document.getElementById('fine').click(); document.getElementById('shut').click(); review.flush()`); } // among many small pictures the yes is in the large view
  for (const [id, t] of Object.entries(a.say || {})) { await press(id, '.talk'); await write(`#i-${id} .say textarea`, t); }
  for (const [id, [x, y, t]] of Object.entries(a.at || {})) { // on the picture of now, opened large
    await b.js(`(() => { const i = review.items.get(${q(id)}), now = (i.pics || []).findIndex((p) => p.now); review.visit(i); review.large(i, now < 0 ? 0 : now); review.flush(); })()`); await nap(150);
    await b.js(`(() => { const m = document.querySelector('#stage img'), r = m.getBoundingClientRect(); m.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + r.width * ${x} / 100, clientY: r.top + r.height * ${y} / 100 })); review.flush(); })()`); await nap(50); await write('#pins textarea', t); await b.js(`document.getElementById('shut').click(); review.flush()`);
  }
  if (a.any) { await b.js('review.open()'); await write('#any', a.any); }
  if (b.errors.length) throw new Error(b.errors.join('\n'));
  console.log(await b.js('review.answer().text'));
} finally { await b.close(); }
