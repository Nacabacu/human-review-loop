// Answers a review page the way a person does, by its own buttons, and prints the text of "Copy all".
//   node answer.mjs page.html '{"pick": {"D1": "B"}, "good": ["P1"], "say": {"P2": "too dark"}, "any": "about everything"}'
import { chrome, nap } from '../skills/human-review-loop/scripts/chrome.mjs';
const [page, what] = process.argv.slice(2), a = JSON.parse(what), b = await chrome(), q = JSON.stringify;
const press = (id, css) => b.js(`(() => { review.visit(review.items.get(${q(id)})); const x = document.getElementById('i-' + ${q(id)})?.querySelector(${q(css)}); if (!x) throw new Error('nothing to press at ' + ${q(id)}); x.click(); })()`);
const write = (css, t) => b.js(`(() => { const x = document.querySelector(${q(css)}); x.value = ${q(t)}; x.oninput(); })()`);
try {
  await b.size(1280, 900); await b.go(page); await nap(200);
  for (const [id, o] of Object.entries(a.pick || {})) await press(id, `.pick > :nth-child(${o.charCodeAt(0) - 64}) input`);
  for (const id of a.good || []) await press(id, '.good');
  for (const [id, t] of Object.entries(a.say || {})) { await press(id, '.talk'); await write(`#i-${id} .say textarea`, t); }
  if (a.any) { await b.js('review.open()'); await write('#any', a.any); }
  if (b.errors.length) throw new Error(b.errors.join('\n'));
  console.log(await b.js('review.answer().text'));
} finally { await b.close(); }
