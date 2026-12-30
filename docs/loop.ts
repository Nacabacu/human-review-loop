// The animation of the README: one comment about one gull, from the first page to the second. docs/pictures.ts makes it.
// All pages in it are pictures of the real page while it is used. Only the pointer, the words on top, the ring and the agent's panel are drawn over them.
import { writeFileSync } from 'node:fs'; import { join } from 'node:path';
import { nap, type Browser } from '../skills/human-review-loop/scripts/chrome.ts';
import { fromFrames } from '../skills/human-review-loop/scripts/film.ts';
import { readPng } from '../skills/human-review-loop/scripts/png.ts';
import { moving } from './gif.ts';
type Box = { x: number; y: number; w: number; h: number };
const W = 760, H = 758, TOP = 90, SCALE = 1.25, NEAR = 1.4, SAY = 'Much too friendly. He steals my letters!';

export async function loop(b: Browser, go: (page: string, w: number, h: number, scale: number) => Promise<{ out: string }>, tmp: string, keep?: string): Promise<Buffer> {
  const pics: Record<string, string> = {}, at: Record<string, Box> = {};
  const take = async (name: string) => { await nap(250); pics[name] = 'data:image/png;base64,' + (await b.shot()).toString('base64'); };
  const box = async (name: string, css: string) => { at[name] = await b.js<Box>(`(() => { const r = [...document.querySelectorAll(${JSON.stringify(css)})].at(-1).getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`); };
  const near = (id: string, up = 70) => b.js(`scrollTo(0, document.getElementById('i-${id}').getBoundingClientRect().top + scrollY - ${up})`);
  const click = async (x: number, y: number) => { for (const type of ['mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); };
  const middle = (r: Box) => [r.x + r.w / 2, r.y + r.h / 2] as const;

  // what the person does
  const heard = await go('platformer/review/page-1', W, H, SCALE);
  await b.js(`review.visit(review.items.get('C-gull'))`); await nap(2600); await near('C-gull'); await box('small', '#i-C-gull img'); await take('page');
  await b.size(W, H, { scale: SCALE * NEAR }); // sharp when the camera is near
  await click(...middle(at.small!)); await nap(300); await box('large', '#stage img'); await box('window', 'dialog[open]'); await take('large');
  const g = at.large!; at.head = { x: g.x + g.w * .47, y: g.y + g.h * .5, w: 0, h: 0 }; await click(at.head.x, at.head.y); await nap(300); await box('large2', '#stage img'); await box('window2', 'dialog[open]'); await take('say0');
  let n = 0; for (let i = 0; i < SAY.length; i += 3) { await b.send('Input.insertText', { text: SAY.slice(i, i + 3) }); await take('say' + ++n); }
  await b.size(W, H, { scale: SCALE });
  await box('shut', '#shut'); await click(...middle(at.shut!)); await nap(300); await b.js('document.activeElement?.blur()'); await near('C-gull'); await box('send', '#send'); await take('ready');
  await click(...middle(at.send!)); for (let k = 0; k < 100 && !/has sent this:/.test(heard.out); k++) await nap(50); await nap(300); await take('sent');
  const text = heard.out.split('has sent this:')[1]?.trim().split('\n').filter((l) => l && !/^Not answered/.test(l)).join('\n'); if (!text?.includes(SAY)) throw new Error('the agent got nothing: ' + heard.out);
  await go('platformer/review/human-review', W, H, SCALE); await b.js(`review.open(review.data.parts.find((p) => p.id === 'this-round'))`); await nap(300); await near('C-gull', 4);
  await box('news', '#i-C-gull .news'); await box('now', '#i-C-gull .pair .now img'); await box('good', '#i-C-gull .good'); await take('next');
  await click(...middle(at.good!)); await nap(300); await b.js('document.activeElement?.blur()'); await near('C-gull', 4); await take('done');

  // the stage. draw(t) shows how it looks after t milliseconds
  writeFileSync(join(tmp, 'loop.html'), `<!doctype html><meta charset="utf-8"><style>
    body{margin:0;width:${W}px;height:${TOP + H}px;overflow:hidden;background:#ffb347;font-family:system-ui,sans-serif;color:#17181c}
    #words{position:absolute;left:0;right:0;top:0;height:${TOP - 24}px;overflow:hidden}#words p{position:absolute;margin:0;left:26px;top:0;line-height:${TOP - 20}px;font-size:35px;font-weight:750;letter-spacing:-.02em;white-space:nowrap}
    #steps{position:absolute;left:26px;right:26px;top:${TOP - 19}px;display:flex;gap:7px}#steps i{flex:1;height:7px;border-radius:4px;background:#17181c33;overflow:hidden}#steps b{display:block;height:100%;background:#17181c;border-radius:4px}
    #view{position:absolute;top:${TOP}px;left:0;width:${W}px;height:${H}px;overflow:hidden;background:#f6f6f7}#camera{position:absolute;inset:0;transform-origin:0 100%}#camera>*{position:absolute}.pic{left:0;top:0;width:${W}px;height:${H}px;background-size:${W}px ${H}px}
    #dark{inset:0;background:#000}#ring{box-sizing:border-box;border:6px solid #f4772e;border-radius:16px}
    #agent{left:22px;right:22px;top:20px;background:#17181c;color:#f3f3f5;border-radius:18px;padding:18px 24px 20px;font:19px/1.5 ui-monospace,Menlo,monospace;white-space:pre-wrap}#agent h2{font:700 21px/1.3 system-ui;margin:0 0 10px;color:#ffb347}#agent mark{background:#ffb347;color:#17181c;border-radius:5px;padding:1px 5px}
    #note{background:#ffb347;color:#17181c;border:3px solid #17181c;font-size:22px;font-weight:650;border-radius:14px;padding:10px 16px;white-space:nowrap}
    #tap{width:70px;height:70px;margin:-35px;border-radius:50%;box-sizing:border-box;border:7px solid #f4772e}#hand{width:46px;height:46px}</style>
    <div id="words"></div><div id="steps">${'<i><b></b></i>'.repeat(5)}</div><div id="view"><div id="camera"><div class="pic" id="under"></div><div class="pic" id="over"></div><div id="dark"></div><div class="pic" id="grow"></div><div id="ring"></div><div id="agent"></div><div id="note">${SAY}</div><div id="tap"></div>
    <svg id="hand" viewBox="0 0 24 24"><path d="M4 2 L4 19.5 L8.6 15.4 L11.6 22 L14.9 20.5 L12 14.1 L18.2 13.8 Z" fill="#17181c" stroke="#fff" stroke-width="1.7" stroke-linejoin="round"/></svg></div></div>`);
  await b.size(W, TOP + H, { scale: SCALE }); await b.go(join(tmp, 'loop.html'));
  const END = await b.js<number>(`(async () => {
    const pics = ${JSON.stringify(pics)}, at = ${JSON.stringify(at)}, text = ${JSON.stringify(text)}, letters = ${n}, SAY = ${JSON.stringify(SAY)}, $ = (id) => document.getElementById(id);
    for (const [k, v] of Object.entries(pics)) { const i = new Image(); i.src = v; await i.decode(); const s = document.createElement('style'); s.textContent = '.p-' + k + '{background-image:url(' + v + ')}'; document.head.append(s); }
    const [a, z] = text.split(SAY); $('agent').append(Object.assign(document.createElement('h2'), { textContent: 'Your agent' }), a, Object.assign(document.createElement('mark'), { textContent: SAY }), z || '');
    const part = (t, from, to) => Math.min(1, Math.max(0, (t - from) / (to - from))), soft = (x) => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2, ease = (t, from, to) => soft(part(t, from, to)), mix = (p, q, x) => p + (q - p) * x;
    const put = (id, on, css = {}) => { const e = $(id); e.style.display = on ? '' : 'none'; Object.assign(e.style, css); }, pic = (id, name, css) => { put(id, !!name, css); if (name) $(id).className = 'pic p-' + name; }, mid = (r) => [r.x + r.w / 2, r.y + r.h / 2], low = (r) => [r.x + r.w * .82, r.y + r.h * .72]; // low: so that the pointer doesn't hide the words
    // when things happen
    const T = { go1: 1100, tap1: 1900, big: 2050, go2: 2900, tap2: 3500, type: 3900, read: 3900 + letters * 130, go3: 0, shut: 0, small: 0, go4: 0, send: 0, panel: 0, fly: 0, land: 0, next: 0, ring1: 0, ring2: 0, go5: 0, good: 0, end: 0 };
    T.go3 = T.read + 1100; T.shut = T.go3 + 600; T.small = T.shut + 120; T.go4 = T.small + 600; T.send = T.go4 + 1500; T.panel = T.send + 500; T.fly = T.panel + 450; T.land = T.fly + 700; T.next = T.land + 2600; T.ring1 = T.next + 900; T.ring2 = T.ring1 + 2300; T.go5 = T.ring2 + 1500; T.good = T.go5 + 800; T.end = T.good + 2600;
    const words = [[0, 'Your agent made this'], [T.big, 'Click what is wrong, and say it'], [T.small, 'Press Send'], [T.panel, 'Your agent gets it directly'], [T.next, 'And shows you what it changed']];
    for (const [, w] of words) $('words').append(Object.assign(document.createElement('p'), { textContent: w }));
    const rest = [330, 640], path = [[0, rest], [T.go1, rest], [T.tap1 - 80, mid(at.small)], [T.go2, mid(at.small)], [T.tap2 - 80, [at.head.x, at.head.y]], [T.tap2 + 150, [at.head.x, at.head.y]], [T.type, [at.head.x - 190, at.head.y + 60]], [T.go3, [at.head.x - 190, at.head.y + 60]], [T.shut - 80, low(at.shut)], [T.go4, low(at.shut)], [T.go4 + 700, low(at.send)], [T.panel, low(at.send)], [T.panel + 500, [610, 600]], [T.go5, [610, 600]], [T.good - 80, low(at.good)], [T.good + 450, low(at.good)], [T.good + 1000, [430, 590]], [1e9, [430, 590]]];
    window.draw = (t) => {
      const back = ease(t, T.end - 420, T.end);
      words.forEach(([from], i) => { const p = $('words').children[i], to = words[i + 1]?.[0] ?? 1e9, y = !i && back > 0 ? 1 - back : (i ? 1 - ease(t, from, from + 320) : 0) - ease(t, to, to + 320) - (i ? back : 0); p.style.transform = 'translateY(' + y * 105 + '%)'; $('steps').children[i].firstChild.style.width = 100 * part(t, from, Math.min(to, T.end - 300)) + '%'; });
      const next = ease(t, T.next, T.next + 550);
      pic('under', t < T.small ? 'page' : t < T.send + 220 ? 'ready' : 'sent');
      if (back > 0) pic('under', 'page'); pic('over', next > 0 ? (t >= T.good + 160 ? 'done' : 'next') : '', { transform: 'translateY(' + (1 - next + back) * 100 + '%)' });
      // the gull grows from its card into the large view, and goes back
      const open = ease(t, T.big, T.big + 450) - ease(t, T.small, T.small + 400), s = at.small, l = t < T.tap2 ? at.large : at.large2, k = mix(s.w / l.w, 1, open), full = open >= 1, d = t < T.tap2 ? at.window : at.window2; put('dark', open > 0 && !full, { opacity: .72 * open });
      pic('grow', open > 0 ? (t < T.tap2 ? 'large' : t < T.type ? 'say0' : 'say' + Math.min(letters, 1 + Math.floor((t - T.type) / 130))) : '', { transformOrigin: '0 0', transform: full ? '' : 'translate(' + (mix(s.x, l.x, open) - l.x * k) + 'px,' + (mix(s.y, l.y, open) - l.y * k) + 'px) scale(' + k + ')', clipPath: full ? '' : 'inset(' + mix(l.y, d.y, open) + 'px ' + mix(${W} - l.x - l.w, ${W} - d.x - d.w, open) + 'px ' + mix(${H} - l.y - l.h, ${H} - d.y - d.h, open) + 'px ' + mix(l.x, d.x, open) + 'px round 14px)' });
      const camera = ease(t, T.tap2 + 200, T.tap2 + 650) - ease(t, T.go3 - 300, T.go3 + 150); $('camera').style.transform = camera ? 'scale(' + mix(1, ${NEAR}, camera) + ')' : '';
      const panel = ease(t, T.panel, T.panel + 450) - ease(t, T.next - 100, T.next + 350), landed = t >= T.land; put('agent', panel > 0, { transform: 'translateY(' + (panel - 1) * 115 + '%)' }); for (const m of $('agent').querySelectorAll('mark')) m.style.opacity = landed ? 1 : 0;
      const fly = ease(t, T.fly, T.land), m = $('agent').querySelector('mark'), r = m.getBoundingClientRect(), [sx, sy] = mid(at.send); put('note', t >= T.fly - 250 && !landed, { left: '0', top: '0', transform: 'translate(' + mix(sx, r.left + r.width / 2, fly) + 'px,' + (mix(sy - 60, r.top - ${TOP} + r.height / 2, fly)) + 'px) translate(-50%,-50%) scale(' + mix(.3, 1, ease(t, T.fly - 250, T.fly)) + ')' });
      const ring = t > T.go4 + 550 && t < T.send + 220 ? [at.send, at.send, 0, T.go4 + 550] : t >= T.ring1 && t < T.go5 ? [at.news, at.now, ease(t, T.ring2, T.ring2 + 450), T.ring1] : null; if (ring) { const [p, q, x, from] = ring, f = (j) => mix(p[j], q[j], x), wide = 8 + 26 * (1 - ease(t, from, from + 300)); put('ring', true, { left: f('x') - wide + 'px', top: f('y') - wide + 'px', width: f('w') + 2 * wide + 'px', height: f('h') + 2 * wide + 'px' }); } else put('ring', false);
      let i = 1; while (path[i][0] <= t) i++; const [t0, p] = path[i - 1], [t1, q] = path[i], x = ease(t, t0, t1), press = [T.tap1, T.tap2, T.shut, T.send, T.good].map((c) => t - c).find((d) => d > -80 && d < 420); const hx = mix(p[0], q[0], x), hy = mix(p[1], q[1], x);
      put('hand', true, { left: mix(hx, rest[0], back) - 7 + 'px', top: mix(hy, rest[1], back) - 4 + 'px', transform: press !== undefined && press < 100 ? 'scale(.82)' : '', transformOrigin: '7px 4px' }); put('tap', press >= 0, { left: hx + 'px', top: hy + 'px', transform: 'scale(' + mix(.3, 1.25, part(press ?? 0, 0, 420)) + ')', opacity: 1 - part(press ?? 0, 200, 460) });
    };
    draw(0); return T.end; })()`);
  const STEP = 60, frames: { png: string; ms: number }[] = [];
  for (let t = 0; t < END; t += STEP) { await b.js(`draw(${t})`); const png = (await b.shot()).toString('base64'), last = frames.at(-1); if (last?.png === png) last.ms += STEP; else frames.push({ png, ms: STEP }); }
  if (b.errors.length) throw new Error(b.errors.join('\n'));
  if (keep) {
    let ms = 0; const list: string[] = []; frames.forEach((f, i) => { list.push(`${i} ${ms}`); writeFileSync(join(keep, `f-${String(i).padStart(3, '0')}.png`), Buffer.from(f.png, 'base64')); ms += f.ms; }); writeFileSync(join(keep, 'frames.txt'), list.join('\n'));
    let now = 0; const film = await fromFrames(b, frames.map((f) => { const x = { at: now / 1000, data: f.png }; now += f.ms; return x; }), now / 1000, 1200); writeFileSync(join(keep, 'loop' + film.suffix), film.bytes); // for places that take films and not GIFs
  }
  return moving(frames.map((f) => { const p = readPng(Buffer.from(f.png, 'base64'))!; return { w: p.width, h: p.height, rgba: p.data, ms: f.ms }; }));
}
