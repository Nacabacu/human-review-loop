// Takes the pictures of the README again: sh examples/build.sh && node docs/pictures.mjs        (PY= a Python with Pillow, for the animation)
import { execFileSync } from 'node:child_process'; import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { chrome, nap } from '../skills/human-review-loop/scripts/chrome.mjs';
const here = (p) => new URL(p, import.meta.url).pathname, tmp = mkdtempSync(join(tmpdir(), 'pictures-')), b = await chrome();
const go = async (page, w, h, scale = 2) => { await b.size(w, h, { scale }); await b.go(here(`../examples/${page}.html`)); await b.js('localStorage.clear(); location.reload()'); await nap(700); };
const show = (id) => b.js(`review.open(review.data.parts.find((p) => p.id === '${id}'))`), top = (id) => b.js(`scrollTo(0, document.getElementById('i-${id}').getBoundingClientRect().top + scrollY - 16)`), good = (...ids) => b.js(`for (const i of ${JSON.stringify(ids)}) document.querySelector('#i-' + i + ' .good').click()`);
const shot = async () => { await b.js('document.activeElement?.blur()'); await nap(400); return b.shot(); }, save = async (name) => writeFileSync(here(name + '.png'), await shot());
const W = 1100, H = 660, slides = [], slide = async (words) => slides.push([words, 'data:image/png;base64,' + (await shot()).toString('base64')]);
try {
  // one picture for each case, and what is behind it
  await go('platformer/review/human-review', 1180, 760); await show('this-round'); await top('L4'); await save('game');
  await go('clinic/review/human-review', 1180, 1010); await show('this-round'); await top('P-when'); await save('clinic');
  await go('platformer/review/human-review', 1180, 970); await save('start');
  await show('look'); await b.js('scrollTo(0, 0)'); await b.size(1180, 720, { scale: 2 }); await save('look');
  await go('noodles/review/human-review', 1180, 660); await show('decide'); await save('choose');
  await go('clinic/review/human-review', 1500, 600); await show('flow'); await b.js(`[...document.querySelectorAll('button')].find((x) => x.textContent === 'Whole map')?.click()`); await save('flow');
  // the animation: one comment, from the first page to the second
  await go('platformer/review/page-1', W, H, 1.5); await show('levels'); await good('L1'); await b.js('scrollTo(0, 0)'); await slide('Your agent puts everything on one page');
  await b.js(`review.large(review.items.get('L2'), 0)`); await nap(300);
  const at = await b.js(`(() => { const r = document.querySelector('#stage img').getBoundingClientRect(); return { x: r.left + r.width * .5625, y: r.top + r.height * .63 }; })()`);
  for (const type of ['mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', { type, ...at, button: 'left', clickCount: 1 }); await nap(200);
  await b.send('Input.insertText', { text: 'The first crab stands exactly where I land. Move him back a little' }); await slide('You click on what is wrong, and say it');
  const text = readFileSync(here('../examples/platformer/review/answer-1.txt'), 'utf8').split('\n').filter((l) => !/^Not answered/.test(l)).join('\n');
  await go('platformer/review/human-review', W, H, 1.5); await show('this-round'); await top('L2'); await slide('The next page shows what you said, and what it did');
  await top('L4'); await slide('And it warns you when something you had approved has changed');
  slides.splice(2, 0, ['You paste one text back into the chat', text]);
  await b.size(W, H + 84, { scale: 1.5 });
  for (const [n, [words, pic]] of slides.entries()) {
    const f = join(tmp, n + '.html'), safe = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    writeFileSync(f, `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#ffb347;font-family:system-ui,sans-serif;color:#17181c}h1{font-size:29px;margin:0;height:84px;display:flex;align-items:center;gap:18px;padding:0 28px}b{display:grid;place-items:center;width:42px;height:42px;border-radius:50%;background:#17181c;color:#ffb347;font-size:21px}img{display:block;width:${W}px;height:${H}px}div{height:${H}px;box-sizing:border-box;background:#17181c;padding:44px 90px}pre{margin:0;font:17px/1.55 ui-monospace,Menlo,monospace;color:#f3f3f5;background:#25262c;border-radius:18px;padding:26px 30px;white-space:pre-wrap;max-height:520px;overflow:hidden}</style><h1><b>${n + 1}</b>${words}</h1>${pic.startsWith('data:') ? `<img src="${pic}">` : `<div><pre>${safe(pic)}</pre></div>`}`);
    await b.go(f); await nap(200); writeFileSync(join(tmp, n + '.png'), await b.shot());
  }
  execFileSync(process.env.PY || 'python3', ['-c', `import sys
from PIL import Image
ims = [Image.open(f).convert("RGB").quantize(200, dither=Image.Dither.NONE) for f in sys.argv[2:]]
ims[0].save(sys.argv[1], save_all=True, append_images=ims[1:], duration=[3200, 3800, 4200, 4200, 5200], loop=0, optimize=True)`, here('loop.gif'), ...slides.map((_, n) => join(tmp, n + '.png'))], { stdio: 'inherit' });
    if (process.env.KEEP) for (const n of slides.keys()) writeFileSync(join(process.env.KEEP, `slide-${n}.png`), readFileSync(join(tmp, n + '.png')));
  if (b.errors.length) throw new Error(b.errors.join('\n'));
} finally { await b.close(); rmSync(tmp, { recursive: true, force: true }); }
