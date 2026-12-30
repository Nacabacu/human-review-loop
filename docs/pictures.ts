// Takes the pictures of the README again: sh examples/build.sh && node docs/pictures.ts
// ONLY=loop makes only the animation. KEEP=<folder> also saves its frames there, and a film of it for places that don't take a GIF.
// The pages are shown the way a person gets them, by serve.ts and with Send, each from a folder of its own.
import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { chrome, nap } from '../skills/human-review-loop/scripts/chrome.ts';
import { loop } from './loop.ts';
const here = (p: string) => new URL(p, import.meta.url).pathname, tmp = mkdtempSync(join(tmpdir(), 'pictures-')), b = await chrome();
const serve = here('../skills/human-review-loop/scripts/serve.ts'), served: string[] = [];
/** Shows a page, and returns what the waiting command has said so far, which is what the agent reads. */
const go = async (page: string, w: number, h: number, scale = 2) => {
  const d = join(tmp, 'page-' + served.length), content = join(d, 'content.json'), said = { out: '' }; mkdirSync(d); copyFileSync(here(`../examples/${page}.html`), join(d, 'human-review.html')); served.push(content);
  spawn('node', [serve, content]).stdout.on('data', (x) => (said.out += x)); let link = ''; for (let n = 0; !link && n < 200; n++) { await nap(50); link = said.out.match(/http:\S+/)?.[0] || ''; } if (!link) throw new Error('no address for ' + page);
  await b.size(w, h, { scale }); await b.go(link); await nap(700); return said;
};
const show = (id: string) => b.js(`review.open(review.data.parts.find((p) => p.id === '${id}'))`), top = (id: string) => b.js(`scrollTo(0, document.getElementById('i-${id}').getBoundingClientRect().top + scrollY - 16)`), good = (...ids: string[]) => b.js(`for (const i of ${JSON.stringify(ids)}) document.querySelector('#i-' + i + ' .good').click()`);
const shot = async () => { await b.js('document.activeElement?.blur()'); await nap(400); return b.shot(); }, save = async (name: string) => writeFileSync(here(name + '.png'), await shot());
const press = (id: string, css: string) => b.js(`(() => { review.visit(review.items.get('${id}')); document.querySelector('#i-${id} ${css}').click(); review.flush(); })()`), say = async (id: string, text: string) => { await press(id, '.talk'); await b.js(`document.querySelector('#i-${id} .say textarea').focus()`); await b.send('Input.insertText', { text }); };
const url = (png: Buffer) => 'data:image/png;base64,' + png.toString('base64'), safe = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
/** A ring around the Send button, for a picture of the page. */
const ring = async () => { const r = await b.js(`(() => { const r = document.getElementById('send').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`); return `<i style="left:${r.x - 9}px;top:${r.y - 9}px;width:${r.w + 18}px;height:${r.h + 18}px"></i>`; };
const W = 1100, H = 660;
const LOOK = `body{margin:0;background:#ffb347;font-family:system-ui,sans-serif;color:#17181c}h1{font-size:29px;margin:0;height:84px;display:flex;align-items:center;gap:18px;padding:0 28px}b{display:grid;place-items:center;width:42px;height:42px;border-radius:50%;background:#17181c;color:#ffb347;font-size:21px}img{display:block;width:100%}div{position:relative}i{position:absolute;box-sizing:border-box;border:5px solid #17181c;border-radius:16px}pre{margin:0;font:16px/1.5 ui-monospace,Menlo,monospace;color:#f3f3f5;background:#17181c;white-space:pre-wrap;overflow:hidden}`;
try {
  writeFileSync(here('loop.gif'), await loop(b, go, tmp, process.env.KEEP));
  if (process.env.ONLY !== 'loop') {
  // one picture for each case, and what is behind it
  await go('platformer/review/human-review', 1180, 760); await show('this-round'); await top('L4'); await save('game');
  await go('clinic/review/human-review', 1180, 1150); await show('this-round'); await b.js(`document.querySelector('#i-P-when .earlier').open = true`); await top('P-when'); await save('clinic');
  await go('platformer/review/human-review', 1180, 800); await press('L2', '.talk'); await press('L2', '.again .chips button:nth-child(1)'); { const r = await b.js<{ x: number; y: number }>(`(() => { const r = document.querySelector('#i-L2 .tap').getBoundingClientRect(); return { x: r.left + r.width * .61, y: r.top + r.height * .63 }; })()`); for (const type of ['mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', { type, ...r, button: 'left', clickCount: 1 }); } await top('L2'); await save('again');
  await go('platformer/review/human-review', 1180, 1130); await save('start');
  await show('look'); await b.js('scrollTo(0, 0)'); await b.size(1180, 720, { scale: 2 }); await save('look');
  await go('noodles/review/human-review', 1180, 660); await show('decide'); await save('choose');
  await go('clinic/review/human-review', 1500, 600); await show('flow'); await b.js(`[...document.querySelectorAll('button')].find((x) => x.textContent === 'Whole map')?.click()`); await save('flow');
  await go('platformer/review/human-review', 1180, 700); await show('feel'); await top('J-jump'); await b.js(`document.querySelector('#i-J-jump input[type=range]').value = 1.4; document.querySelector('#i-J-jump input[type=range]').dispatchEvent(new Event('input', { bubbles: true }))`); await nap(400); await save('films');
  await go('noodles/review/human-review', 1180, 760); await show('words'); await nap(300); await b.js(`document.querySelector('.unfold')?.click()`); await nap(300); await b.js('scrollTo(0, 0)'); const spot = await b.js<{ x: number; y: number }>(`(() => { const r = document.querySelectorAll('.beside [data-i]')[4].getBoundingClientRect(); return { x: r.left + 90, y: r.top + r.height / 2 }; })()`); await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...spot }); await nap(300); await save('texts');
  // sending
  const first = await go('platformer/review/page-1', W, H, 1.5); await show('levels'); await good('L1'); await b.js('scrollTo(0, 0)');
  await b.js(`review.large(review.items.get('L2'), 0)`); await nap(300);
  const at = await b.js(`(() => { const r = document.querySelector('#stage img').getBoundingClientRect(); return { x: r.left + r.width * .5625, y: r.top + r.height * .63 }; })()`);
  for (const type of ['mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', { type, ...at, button: 'left', clickCount: 1 }); await nap(200);
  await b.send('Input.insertText', { text: 'The first crab stands exactly where I land. Move him back a little' });
  await b.js(`document.getElementById('shut').click()`); await nap(200); await press('D1', '.pick > :nth-child(1) input'); await say('C-gull', 'Much too friendly. He steals my letters!'); await say('J-jump', 'Feels like the moon. He should fall faster');
  for (const id of ['L3', 'L4', 'L5', 'L6', 'C-puffin', 'C-crab']) await press(id, '.good'); await b.js(`review.visit(review.items.get('J-jump'))`); await nap(2600);
  const over = await ring(), sending = url(await shot());
  await b.js(`document.getElementById('send').click()`); for (let n = 0; n < 100 && !/has sent this:/.test(first.out); n++) await nap(50); await nap(400);
  const text = first.out.split('has sent this:')[1]?.trim().split('\n').filter((l) => !/^Not answered/.test(l)).join('\n').replace(/\n\n/g, '\n'); if (!text) throw new Error('the agent got nothing: ' + first.out);
  await b.size(W, 836, { scale: 2 }); writeFileSync(join(tmp, 'send.html'), `<!doctype html><meta charset="utf-8"><style>${LOOK}h1{height:64px;font-size:24px}</style><h1>You press Send</h1><div style="height:330px;overflow:hidden"><div style="position:absolute;bottom:0;left:0;right:0"><img src="${sending}">${over}</div></div><h1>Your agent has it at once</h1><pre style="height:378px;box-sizing:border-box;padding:20px 28px">${safe(text)}</pre>`); await b.go(join(tmp, 'send.html')); await nap(300); writeFileSync(here('send.png'), await b.shot());
  }
  if (b.errors.length) throw new Error(b.errors.join('\n'));
} finally { for (const c of served) spawnSync('node', [serve, c, '--stop']); await b.close(); rmSync(tmp, { recursive: true, force: true }); }
