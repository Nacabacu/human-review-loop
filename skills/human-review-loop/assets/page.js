// The review page. The builder puts in #data (what is on the page) and #media (pictures, sounds, films as data addresses).
// S.v holds everything the person touched, and the text to copy is made of it:
//   "pick ID" = "A|print"   "ok ID" = print   "say ID" = comment   "about ID" = [topics]   "pins ID" = [{p: picture, x, y, t}]   "of ID" = print   "any" = text
// A print is a fingerprint of the item. When the item changes, its print changes: the old answer or tick no longer counts, and a comment ("of" is the print it was written for) is shown as old.
const byId = (id) => document.getElementById(id);
const all = (q, root = document) => [...root.querySelectorAll(q)];
const D = JSON.parse(byId('data').textContent);
const M = JSON.parse(byId('media').textContent);
const KEY = 'human-review:' + D.id;

const I = new Map();
for (const p of D.parts) for (const s of p.sections) { s.key = p.id + '/' + s.id; for (const i of s.items) { i.part = p; i.section = s; I.set(i.id, i); } }
// The first part shows things that live in other parts: what the person approved and has changed, and what they asked for
const R = D.parts.find((p) => p.sections[0].refs); if (R) R.sections[0].items = R.sections[0].refs.map((id) => I.get(id));
const itemsOf = (p) => p.sections.flatMap((s) => s.items);
const upOf = (id) => [...new Set(I.get(id).from || [])], kids = new Map();
for (const i of I.values()) for (const f of upOf(i.id)) kids.set(f, [...(kids.get(f) || []), i.id]);
const asks = (i) => !!(i.options || i.tick);
const mine = (p) => itemsOf(p).some(asks);

function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const k in props) {
    if (props[k] == null || props[k] === false) continue;
    if (k === 'class') e.className = props[k];
    else if (k in e && k !== 'list') e[k] = props[k];
    else e.setAttribute(k, props[k]);
  }
  e.append(...kids.flat().filter((x) => x != null && x !== false && x !== ''));
  return e;
}
const btn = (text, onclick, props = {}) => el('button', { type: 'button', onclick, ...props }, text);

// ---- what the person touched
let S = { v: {}, copied: '', past: [] };
try { S = Object.assign(S, JSON.parse(localStorage.getItem(KEY))); } catch {}
let kept = true;
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); kept = true; } catch { kept = false; } };
function set(key, value) {
  if (!value || value.length === 0) delete S.v[key]; else S.v[key] = value;
  const [, kind, id] = key.match(/^(say|about|pins) (.*)/) || [];
  if (kind) { if (S.v['say ' + id] || S.v['about ' + id] || S.v['pins ' + id]) S.v['of ' + id] = I.get(id)?.print; else delete S.v['of ' + id]; }
  keep(); show();
}
function dropOld() {
  for (const i of I.values()) {
    const a = S.v['pick ' + i.id];
    if (a && (a.slice(a.indexOf('|') + 1) !== i.print || !i.options?.[a.split('|')[0]])) delete S.v['pick ' + i.id];
    if (S.v['ok ' + i.id] && (S.v['ok ' + i.id] !== i.print || !i.tick)) delete S.v['ok ' + i.id];
  }
}
dropOld();
const picked = (i) => (S.v['pick ' + i.id] || '').split('|')[0];
const pins = (i) => (S.v['pins ' + i.id] || []).filter((p) => p.t);
const talked = (i) => !!(S.v['say ' + i.id] || S.v['about ' + i.id] || pins(i).length);
const fine = (i) => !!(picked(i) || S.v['ok ' + i.id]);
const isOld = (i) => talked(i) && !!S.v['of ' + i.id] && S.v['of ' + i.id] !== i.print;
const isOpen = (i) => asks(i) && !fine(i) && (!talked(i) || isOld(i));

// ---- pictures
const shape = (p) => (p.w && p.h ? p.w / p.h : 1);
const isLong = (p) => p.w && p.h / p.w > 2.4;
const picture = (p, alt) => (p.src
  ? el('span', { class: 'pic' + (isLong(p) ? ' long' : '') + (p.clear && !p.back ? ' clear-back' : ''), style: p.back ? 'background:' + p.back : null }, el('img', { src: M[p.src], alt, loading: 'lazy', decoding: 'async', width: p.w, height: p.h, class: p.pixel ? 'pixel' : null }))
  : el('span', { class: 'pic none', role: 'img', 'aria-label': alt + ': no picture' }));
function pictures(i, list, first = 0) {
  if (!list?.length) return null;
  const real = list.find((p) => p.src);
  const row = el('div', { class: 'pics' }, list.map((p, n) => btn('', () => large(i, first + n), { 'aria-label': 'Show ' + i.name + ' large' + (p.label ? ', ' + p.label : '') })));
  if (section?.trees && list.length === 2) row.classList.add('two');
  else if (real && shape(real) < .8) row.classList.add('upright');
  else if (list.length === 2 && (i.section.layout === 'grid' || (real && shape(real) < 1.25))) row.classList.add('two');
  if (real) row.style.setProperty('--shape', shape(real));
  [...row.children].forEach((b, n) => b.append(picture(list[n], i.name + (list[n].label ? ', ' + list[n].label : '')), (i.pics?.includes(list[n]) ? list[n].label || '' : '') + (list[n].src ? '' : (list[n].label ? ': ' : '') + 'no picture')));
  return row;
}
const allPics = (i) => [...(i.pics || []), ...Object.entries(i.options || {}).filter(([, o]) => o.pic).map(([k, o]) => ({ ...o.pic, label: k }))];

// ---- sound
let song = null;
function stop() { if (song) { song.audio.pause(); song.button.classList.remove('on'); song = null; } }
function play(button, s) {
  const same = song?.button === button; stop(); if (same) return;
  const audio = new Audio(M[s.src]); audio.loop = !!s.loop; audio.onended = stop;
  song = { audio, button }; button.classList.add('on'); audio.play().catch(stop);
}

// ---- one thing on the page
function comment(box, i, focus) {
  let s = all(':scope .say', box)[0];
  if (!s) {
    const t = el('textarea', { 'aria-label': 'Your comment on ' + i.name, placeholder: 'What should change?', value: S.v['say ' + i.id] || '' });
    t.oninput = () => set('say ' + i.id, t.value.trim());
    s = el('div', { class: 'say' });
    if (i.about) s.append(el('p', {}, 'It is about'), el('div', { class: 'chips' }, i.about.map((w) => btn(w, () => {
      const now = S.v['about ' + i.id] || [];
      set('about ' + i.id, now.includes(w) ? now.filter((x) => x !== w) : i.about.filter((x) => x === w || now.includes(x)));
    }, { 'data-about': w }))));
    s.append(t);
    if (box.tagName === 'TR') box.children[Math.max(0, box.children.length - 2)].append(s); else box.append(s);
    all('.talk', box)[0].hidden = true;
  }
  paint(box, i);
  if (focus) all('textarea', s)[0].focus();
}
const yesWord = (i) => (i.lost?.gone ? 'Fine without it' : i.said?.at(-1).no ? 'Fine, leave it' : 'Looks good');
function actions(i, box) {
  return el('div', { class: 'acts' },
    i.tick && btn(yesWord(i), () => set('ok ' + i.id, S.v['ok ' + i.id] ? '' : i.print), { class: 'good' }),
    i.options && btn('Take my answer away', () => { all('.pick input', box()).forEach((r) => (r.checked = false)); set('pick ' + i.id); }, { class: 'undo' }),
    btn(i.said ? 'Still not right' : 'Comment', () => comment(box(), i, true), { class: 'talk' }));
}
function question(i) {
  const list = Object.entries(i.options), offset = (i.pics || []).length, withPic = list.filter(([, o]) => o.pic);
  return el('fieldset', { class: 'pick' + (withPic.length ? ' pictured' : ''), 'aria-label': i.name }, list.map(([k, o]) => {
    const r = el('input', { type: 'radio', name: i.id, value: k, checked: picked(i) === k });
    r.onchange = () => set('pick ' + i.id, k + '|' + i.print);
    const label = el('label', {}, r, el('span', {}, el('b', {}, k + '. '), o.text), i.advice === k && el('em', {}, 'My advice'));
    if (o.pic) label.append(pictures(i, [o.pic], offset + withPic.findIndex(([x]) => x === k)));
    return label;
  }));
}
// What happened to a thing since the person last spoke about it
function news(i) {
  if (!i.lost && !i.said) return null;
  const box = el('div', { class: 'news' }), row = (who, ...what) => el('div', {}, el('dt', {}, who), el('dd', {}, ...what));
  if (i.lost) {
    box.classList.add('lost'); box.append(el('p', {}, el('b', {}, 'You approved this in round ' + i.lost.round + '. '), i.lost.gone ? 'It is not on the page any more.' : 'It has changed since: ' + i.lost.what.join(', ') + '.'));
    const l = el('dl', {}); if (i.lost.was?.length) l.append(row('It was', i.lost.was.join('\n'))); l.append(row('Why', i.lost.why || 'Nobody has said why. It may be a mistake.')); box.append(l);
  }
  if (i.said?.at(-1).no) box.classList.add('lost');
  if (i.said) box.append(el('dl', {}, i.said.flatMap((r) => [row('You said' + (i.said.length > 1 ? ', round ' + r.round : ''), r.words.join('\n')), row(r.no ? 'Not done' : 'I did', r.did || 'Nothing yet.')])));
  if (i.see?.length) box.append(el('div', { class: 'exits' }, 'See it at', i.see.map((id) => btn(I.get(id).name, () => visit(I.get(id))))));
  return box;
}
function thing(i) {
  const a = el('article', { id: 'i-' + i.id, 'data-i': i.id });
  a.append(el('div', { class: 'top' }, el('h3', {}, (i.options ? i.id + '. ' : '') + i.name), el('small', {}, [i.tag, !i.auto && !i.options && i.id.length < 20 && i.id].filter(Boolean).join(' \u00b7 ')), i.name2 && el('div', { class: 'second', lang: D.lang2 }, i.name2)));
  const what = news(i); if (what) a.append(what);
  if (i.cells) a.append(el('dl', { class: 'facts' }, i.cells.slice(1).map((c, n) => el('div', {}, el('dt', {}, i.section.cols[n + 1]), el('dd', { lang: i.section.colLangs?.[n + 1] }, String(c))))));
  if (i.text) a.append(el('p', {}, i.text));
  if (i.text2) a.append(el('p', { lang: D.lang2 }, i.text2));
  if (i.html) a.append(el('div', { class: 'doc', innerHTML: i.html }));
  if (i.pics) a.append(pictures(i, i.pics));
  for (const v of i.videos || []) a.append(el('video', { src: M[v.src], controls: true, muted: true, loop: true, playsInline: true, preload: 'metadata', 'aria-label': v.label || i.name }));
  if (i.facts) a.append(el('dl', { class: 'facts' }, i.facts.map(([n, v]) => el('div', {}, el('dt', {}, n), el('dd', {}, String(v))))));
  if (i.colors) a.append(el('ul', { class: 'colors' }, i.colors.map(([n, c]) => { const s = el('i', {}); s.style.background = c; return el('li', {}, s, el('b', {}, n), el('span', {}, c)); })));
  if (i.sounds) a.append(el('div', { class: 'sounds' }, i.sounds.map((s) => { const b = btn(s.label || 'Play', () => play(b, s), { class: 'play' }); return b; })));
  if (i.links) a.append(el('div', { class: 'links' }, i.links.map((l) => el('a', { href: l.href, target: '_blank', rel: 'noreferrer' }, l.label))));
  if (i.next?.length) a.append(el('div', { class: 'exits' }, 'Leads to', i.next.map((n) => btn((n.label ? n.label + ' \u2192 ' : '\u2192 ') + I.get(n.to).name, () => visit(I.get(n.to))))));
  if (i.options) a.append(question(i));
  if (i.why) a.append(el('p', { class: 'why' }, i.why));
  a.append(actions(i, () => a));
  const T = treesWith.get(i.id); if (T && (T.length > 1 || section !== T[0].home)) all('.acts', a)[0].append(btn(T.length > 1 ? 'All ' + T.length + ' trees with it' : 'Its family tree', () => showTrees(i), { class: 'kin' }));
  if (S.v['say ' + i.id] || S.v['about ' + i.id]) comment(a, i);
  paint(a, i);
  return a;
}
function paint(box, i) {
  box.classList.toggle('isgood', fine(i)); box.classList.toggle('issaid', talked(i));
  const g = all('.good', box)[0]; if (g) { const on = !!S.v['ok ' + i.id]; g.setAttribute('aria-pressed', on); g.textContent = (on ? '\u2713 ' : '') + yesWord(i); }
  const u = all('.undo', box)[0]; if (u) u.hidden = !picked(i);
  all('[data-about]', box).forEach((b) => b.setAttribute('aria-pressed', (S.v['about ' + i.id] || []).includes(b.dataset.about)));
  const old = all('.old', box)[0];
  if (!isOld(i)) old?.remove();
  else if (!old) (all('.say', box)[0] || (box.tagName === 'TR' ? box.children[0] : box)).prepend(el('p', { class: 'old' }, 'You wrote this before the last change. ', btn('Take it away', () => { for (const k of ['say ', 'about ', 'pins ', 'of ']) delete S.v[k + i.id]; keep(); all('.say', box)[0]?.remove(); all('.talk', box)[0].hidden = false; show(); })));
  if (box.tagName !== 'ARTICLE') return;
  const spots = pins(i); let l = all('.spots', box)[0];
  if (!spots.length) l?.remove();
  else { if (!l) { l = el('ol', { class: 'spots' }); box.append(l); } l.replaceChildren(...spots.map((p) => el('li', {}, p.t + (allPics(i).length > 1 ? ' (' + p.p + ')' : '')))); }
}
function table(s) {
  const body = el('tbody', {}, el('tr', { class: 'names' }, s.cols.map((c) => el('th', { scope: 'col' }, c)), el('th', { 'aria-label': 'Your answer' })));
  const lang = s.colLangs || [];
  return [el('div', { class: matchMedia('(max-width:860px)').matches && s.cols.length > 3 ? 'scroll' : '' }, el('table', { class: 'rows' }, body)), (i) => {
    if (i.head) body.append(el('tr', { class: 'headrow' }, el('td', { colSpan: s.cols.length + 1 }, i.head)));
    const r = el('tr', { id: 'i-' + i.id, 'data-i': i.id }, i.cells.map((c, n) => el('td', { lang: lang[n], 'data-col': n && s.cols.length > 2 ? s.cols[n] : null }, String(c))));
    r.append(el('td', {}, actions(i, () => r))); const what = news(i); if (what) r.children[0].append(what);
    if (S.v['say ' + i.id] || S.v['about ' + i.id]) comment(r, i);
    paint(r, i); body.append(r);
  }];
}

// ---- a flow. The first way out of a step is the normal path and stays on one line; the others branch off below.
// Ways back are dashed. Lines run through the gaps between the columns, never through a step
function flowMap(s) {
  const W = 146, GAP = 112, V = 38, TALL = 176, LOW = 72, PAD = 22, LANE = 26, nodes = [...s.items], edges = [];
  for (const i of s.items) for (const n of i.next || []) {
    let b = I.get(n.to); if (b.section !== s) { b = { name: 'Go on: ' + b.section.name, away: b, next: [], kind: 'end' }; nodes.push(b); }
    edges.push({ a: i, b, t: n.label || '' });
  }
  const out = new Map(nodes.map((i) => [i, edges.filter((e) => e.a === i)])), state = new Map(), order = [];
  const walk = (i) => { state.set(i, 1); for (const e of out.get(i)) { if (state.get(e.b) === 1) e.back = true; else if (!state.has(e.b)) walk(e.b); } state.set(i, 2); order.unshift(i); };
  const starts = nodes.filter((i) => i.kind === 'start'); for (const i of [...(starts.length ? starts : [nodes[0]]), ...nodes]) if (!state.has(i)) walk(i);
  const level = new Map(nodes.map((i) => [i, 0])), on = (i) => out.get(i).filter((e) => !e.back);
  for (const i of order) for (const e of on(i)) level.set(e.b, Math.max(level.get(e.b), level.get(i) + 1));
  // rows: a chain of steps takes the nearest row that is free along its whole length
  const row = new Map(), taken = new Set(), at = new Set();
  const put = (i, from, near) => {
    const c = [i]; let join = null; for (;;) { const e = on(c.at(-1))[0]; if (!e) break; if (row.has(e.b)) { join = e.b; break; } c.push(e.b); }
    const lo = from == null ? level.get(i) : from + 1, hi = Math.max(level.get(c.at(-1)), join ? level.get(join) - 1 : 0), free = (r) => { for (let l = lo; l <= hi; l++) if (taken.has(l + ',' + r)) return false; return true; };
    let r = near; while (!free(r)) r++; for (let l = lo; l <= hi; l++) taken.add(l + ',' + r);
    for (const x of c) { row.set(x, r); at.add(level.get(x) + ',' + r); }
  };
  const first = (starts[0] || nodes[0]); put(first, null, 0);
  for (const i of [first, ...order]) { if (!row.has(i)) put(i, null, 1); }
  // branches near their step: done again now that every chain is known
  row.clear(); taken.clear(); at.clear(); put(first, null, 0); for (const i of order) { if (!row.has(i)) put(i, null, 1); for (const e of on(i)) if (!row.has(e.b)) put(e.b, level.get(i), Math.max(1, row.get(i))); }
  const tall = (i) => (i.pics?.some((p) => p.src) ? TALL : LOW), rows = Math.max(...row.values()) + 1, high = Array.from({ length: rows }, (_, r) => Math.max(LOW, ...nodes.filter((i) => row.get(i) === r).map(tall)));
  const clear = (r, l1, l2) => { for (let l = l1 + 1; l < l2; l++) if (at.has(l + ',' + r)) return false; return true; };
  for (const e of edges) {
    e.l1 = level.get(e.a); e.l2 = level.get(e.b); e.r1 = row.get(e.a); e.r2 = row.get(e.b);
    e.how = e.back ? (e.l1 - e.l2 === 1 ? 'near' : 'below') : e.r1 === e.r2 && clear(e.r1, e.l1, e.l2) ? 'straight' : e.r1 !== e.r2 && clear(e.r2, e.l1, e.l2) ? 'branch' : e.r1 !== e.r2 && clear(e.r1, e.l1, e.l2) ? 'join' : 'above';
  }
  const lanes = (how) => { const used = []; for (const e of edges.filter((x) => x.how === how).sort((a, b) => Math.abs(a.l1 - a.l2) - Math.abs(b.l1 - b.l2))) { const lo = Math.min(e.l1, e.l2) - .5, hi = Math.max(e.l1, e.l2) + .5; let k = 0; while (used[k]?.some(([a, b]) => lo < b && hi > a)) k++; (used[k] ||= []).push([lo, hi]); e.lane = k; } return used.length; };
  const up = lanes('above'), down = lanes('below'), top = PAD + up * LANE, mid = high.map((_, r) => top + high.slice(0, r).reduce((a, b) => a + b + V, 0) + high[r] / 2), foot = top + high.reduce((a, b) => a + b + V, 0) - V;
  const X = (l) => PAD + l * (W + GAP), round = (P) => P.map(([x, y], k) => {
    if (!k) return `M${x} ${y}`; if (k === P.length - 1) return `L${x} ${y}`;
    const cut = ([u, v]) => { const d = Math.hypot(u - x, v - y), q = Math.min(9, d / 2) / (d || 1); return `${x + (u - x) * q} ${y + (v - y) * q}`; };
    return `L${cut(P[k - 1])}Q${x} ${y} ${cut(P[k + 1])}`;
  }).join('');
  for (const e of edges) {
    const r = X(e.l1) + W, y1 = mid[e.r1], y2 = mid[e.r2], x2 = X(e.l2), end = x2 + W, half = (GAP + 14) / 2;
    if (e.how === 'straight') { e.P = [[r, y1], [x2 - 4, y1]]; e.x = r + half; e.y = y1; }
    if (e.how === 'branch') { e.P = [[r, y1], [r + 16, y1], [r + 16, y2], [x2 - 4, y2]]; e.x = r + half; e.y = y2; }
    if (e.how === 'join') { e.P = [[r, y1], [x2 - 16, y1], [x2 - 16, y2], [x2 - 4, y2]]; e.x = x2 - GAP + half - 14; e.y = y1; }
    if (e.how === 'above') { const y = PAD + (up - 1 - e.lane) * LANE + 8, u = r + 24 + e.lane * 5, v = x2 - 24 - e.lane * 5; e.P = [[r, y1], [u, y1], [u, y], [v, y], [v, y2], [x2 - 4, y2]]; e.x = (u + v) / 2; e.y = y; e.wide = true; }
    if (e.how === 'near') { const x = X(e.l1); e.P = e.r1 === e.r2 ? [[x, y1 + 20], [end + 4, y1 + 20]] : [[x, y1 + 20], [end + 30, y1 + 20], [end + 30, y2 + 20], [end + 4, y2 + 20]]; e.x = end + half; e.y = y1 + 20; e.under = true; }
    if (e.how === 'below') { const x = X(e.l1), y = foot + 22 + e.lane * LANE, u = x - 24 - e.lane * 5, v = end + 30 + e.lane * 5; e.P = [[x, y1 + 20], [u, y1 + 20], [u, y], [v, y], [v, y2 + 20], [end + 4, y2 + 20]]; e.x = e.a === e.b ? x + W / 2 : (u + v) / 2; e.y = y; e.wide = true; }
  }
  const w = PAD * 2 + (Math.max(...level.values()) + 1) * (W + GAP) - GAP, h = foot + PAD + down * LANE;
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), draw = (tag, p, t) => { const e = document.createElementNS(NS, tag); for (const k in p) e.setAttribute(k, p[k]); if (t) e.textContent = t; svg.append(e); };
  svg.setAttribute('width', w); svg.setAttribute('height', h); svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = '<defs><marker id="tip" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L8 4L0 8z"/></marker></defs>';
  for (const e of edges) draw('path', { d: round(e.P), 'marker-end': 'url(#tip)', class: e.back ? 'again' : 'on' });
  for (const e of edges) if (e.t) {
    if (e.wide) { draw('text', { x: e.x, y: e.y + 4 }, squeeze(e.t, 40)); continue; }
    const two = ['', '']; for (const word of e.t.split(/\s+/)) { const k = two[1] || (two[0] + ' ' + word).trim().length > 14 && two[0] ? 1 : 0; two[k] = (two[k] + ' ' + word).trim(); }
    if (!two[1]) draw('text', { x: e.x, y: e.y + (e.under ? 16 : -7) }, squeeze(two[0], 16));
    else { draw('text', { x: e.x, y: e.y + (e.under ? 16 : -22) }, squeeze(two[0], 16)); draw('text', { x: e.x, y: e.y + (e.under ? 31 : -7) }, squeeze(two[1], 16)); }
  }
  const board = el('div', {}, nodes.map((i) => {
    const b = btn('', () => visit(i.away || i), { class: (i.away ? 'away' : i.kind || 'step') + '-step', 'data-m': i.id }), pic = i.pics?.find((q) => q.src), H = tall(i);
    if (pic) b.append(picture(pic, '')); b.append(i.name);
    Object.assign(b.style, { left: X(level.get(i)) + 'px', top: mid[row.get(i)] - H / 2 + 'px', width: W + 'px', height: H + 'px' }); return b;
  }), svg);
  const map = el('div', { class: 'map', tabIndex: 0, role: 'region', 'aria-label': 'Map of ' + s.name }, board), size = el('div', { class: 'chips mapsize' });
  const fit = () => {
    const room = (map.clientWidth || w) / w, small = room < .76, z = Math.min(1, small ? (s.whole ? Math.max(.25, room) : .76) : room);
    Object.assign(board.style, { width: w * z + 'px', height: h * z + 'px' }); board.style.setProperty('--z', z); size.hidden = !small;
    size.replaceChildren(...[['Readable', false], ['Whole map', true]].map(([t, k]) => btn(t, () => { s.whole = k; fit(); }, { 'aria-pressed': String(!!s.whole === k) })), el('span', { class: 'count' }, s.whole ? '' : 'The map goes on to the right.'));
  };
  new ResizeObserver(fit).observe(map); fit();
  return el('div', {}, size, map);
}

// ---- parts
let part = null, section = null, filter = {}, queue = [], add = null;
const pos = {}, lastSection = {};
const watcher = new IntersectionObserver((E) => { if (E.some((e) => e.isIntersecting)) more(); }, { rootMargin: '1200px' });
function more(n = 30) { if (!add) return; queue.splice(0, n).forEach(add); const end = byId('end'); if (!end) return; watcher.unobserve(end); if (queue.length) watcher.observe(end); else end.remove(); } // watched anew each time: the watcher only speaks when something changes
const spot = () => (part ? part.id + '/' + section.id : 'start');
const pressed = (list, now, pick) => el('div', { class: 'chips' }, list.map(([k, n]) => btn(n, () => pick(k), { 'aria-pressed': String(k === now) })));
const groups = [...new Set(D.parts.map((p) => p.group))];

function open(p, s, { quiet = false, stay = false } = {}) {
  stop(); if (!quiet) pos[spot()] = scrollY;
  part = p || null; section = p ? s || lastSection[p.id] || p.sections[0] : null; if (p) lastSection[p.id] = section;
  watcher.disconnect(); queue = []; add = null;
  const m = byId('main'); m.replaceChildren(); byId('where').textContent = p ? p.name : 'Start';
  byId('burger').parentNode.classList.remove('open'); byId('burger').setAttribute('aria-expanded', false);
  if (!p) startPage(m); else partPage(m);
  show();
  const y = stay ? scrollY : pos[spot()] || 0;
  while (queue.length && document.body.scrollHeight < y + innerHeight) more();
  scrollTo(0, y);
  history.replaceState(null, '', '#' + (p ? spot() : 'start'));
}
function startPage(m) {
  const any = el('textarea', { id: 'any', placeholder: 'About the whole project, or many things at once', value: S.v.any || '' });
  any.oninput = () => set('any', any.value.trim());
  m.append(el('h1', {}, D.title), el('p', { class: 'intro' }, D.intro));
  if (D.news) m.append(el('p', { class: 'news' + (R?.sections[0].lost ? ' lost' : '') }, el('b', {}, 'Round ' + D.round + '. '), D.news));
  for (const g of groups) m.append(el('h2', {}, g), el('div', { class: 'start' }, D.parts.filter((p) => p.group === g).map((p) => btn('', () => open(p), { 'data-start': p.id }))));
  all('[data-start]', m).forEach((b) => { const p = D.parts.find((x) => x.id === b.dataset.start); b.append(el('b', {}, p.name, mine(p) && el('em', { class: 'left', 'data-left': p.id })), el('span', {}, p.say || '')); });
  m.append(el('h2', {}, el('label', { htmlFor: 'any' }, 'Anything else')), any, el('p', { class: 'intro', style: 'margin-top:24px' }, 'Your answers stay in this browser until you press Clear. Made on ' + D.made + '.'));
}
function partPage(m) {
  const s = section, f = (filter[s.key] ||= { see: 'all', tag: '' });
  if (s.trees) return treePage(m, s, f);
  m.append(el('h1', {}, part.name)); if (part === R) m.append(el('p', { class: 'intro' }, D.news)); else if (part.say) m.append(el('p', { class: 'intro' }, part.say));
  if (part.sections.length > 1) m.append(pressed(part.sections.map((x) => [x.id, x.name]), s.id, (k) => open(part, part.sections.find((x) => x.id === k))));
  if (s.intro) m.append(el('p', { class: 'intro' }, s.intro));
  if (s.flow) m.append(flowMap(s));
  const tags = [...new Set(s.items.flatMap((i) => i.tags || []))], again = () => { pos[spot()] = 0; open(part, s, { quiet: true, stay: true }); };
  if (tags.length > 1 && part !== R) m.append(pressed([['', 'Everything'], ...tags.map((t) => [t, t])], f.tag, (k) => { f.tag = k; again(); }));
  if (s.items.length > 8) m.append(pressed([['all', 'All'], ...(s.items.some(asks) ? [['open', 'Not looked at']] : []), ['said', 'My comments']], f.see, (k) => { f.see = k; again(); }));
  // what is approved and has not changed is folded away, but counted
  const yes = part === R ? [] : s.items.filter((i) => i.yes && !talked(i)), fold = yes.length && !f.yes && f.see === 'all' && !f.tag;
  if (yes.length && f.see === 'all' && !f.tag) m.append(el('p', { class: 'count' }, yes.length + ' approved by you and unchanged. ', btn(f.yes ? 'Fold away' : 'Show', () => { f.yes = !f.yes; again(); }, { class: 'small unfold' })));
  const list = s.items.filter((i) => !(fold && yes.includes(i)) && (!f.tag || (i.tags || []).includes(f.tag)) && (f.see === 'all' || (f.see === 'open' ? isOpen(i) : talked(i))));
  if (s.items.length > 8) m.append(el('p', { class: 'count' }, list.length ? list.length + ' of ' + s.items.length : fold ? 'Nothing else here.' : 'Nothing here. Press All to see everything.'));
  if (s.cols) { const [t, row] = table(s); m.append(t); add = row; }
  else { const box = el('div', { class: s.layout === 'grid' ? 'grid' : '' }); m.append(box); add = (i) => box.append(thing(i)); }
  queue = [...list]; m.append(el('div', { id: 'end', style: 'height:1px' })); more();
}
function jump(i) {
  while (!byId('i-' + i.id) && queue.length) more();
  const a = byId('i-' + i.id); if (!a) return;
  a.scrollIntoView({ block: a.offsetHeight > innerHeight * .7 ? 'start' : 'center' }); all('.here').forEach((x) => x.classList.remove('here')); a.classList.add('here'); setTimeout(() => a.classList.remove('here'), 2500);
}
function visit(i) {
  if (!i) return; if (i.section.trees) return visitTree(i, i.section); filter[i.section.key] = { see: 'all', tag: '', yes: true };
  if (section !== i.section || !byId('i-' + i.id)) open(i.part, i.section);
  jump(i);
}

// ---- family trees: one column for each generation, lines from parents to children, and the chosen one in full beside them
let lastTree = null;
const kin = (id, way, found = []) => { for (const n of way(id)) if (!found.includes(n)) { found.push(n); kin(n, way, found); } return found; };
const downOf = (id) => kids.get(id) || [], line = (id) => new Set([...kin(id, upOf), id, ...kin(id, downOf)]);
const genOf = (id) => { const i = I.get(id); return (i.gen ??= upOf(id).length ? 1 + Math.max(...upOf(id).map(genOf)) : 0); };
const treesWith = new Map();
for (const s of D.parts.flatMap((p) => p.sections)) if (s.layout === 'tree') {
  if (!s.trees?.length) { // without a list: everything that hangs together is one tree
    const seen = new Set(); s.trees = [];
    for (const { id } of s.items) if (!seen.has(id)) { const all = kin(id, (n) => [...upOf(n), ...downOf(n)], [id]); all.forEach((n) => seen.add(n)); s.trees.push({ of: all.find((n) => !upOf(n).length), all }); }
  }
  for (const t of s.trees) { t.home = s; t.all ||= [...line(t.of)]; for (const id of t.all) treesWith.set(id, [...(treesWith.get(id) || []), t]); }
}
const face = (i) => (i.pics || []).findLast((p) => p.now) || (i.pics || []).findLast((p) => p.src);
function tree(t) {
  const items = t.all.map((id) => I.get(id)), low = Math.min(...t.all.map(genOf)), names = t.home.gens || [], count = Math.max(names.length, ...t.all.map((id) => genOf(id) - low + 1));
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), nodes = new Map(), side = el('div', { class: 'chosen' }), main = I.get(t.of); let now = null;
  const cols = Array.from({ length: count }, (_, g) => {
    const here = items.filter((i) => genOf(i.id) - low === g), col = el('div', { class: 'gen' }), stack = el('div', { class: 'members' + (here.length > 3 ? ' n' + Math.min(here.length, 5) : '') });
    for (const i of here) {
      const p = face(i), twice = items.some((k) => (k.from || []).filter((x) => x === i.id).length > 1);
      const b = btn('', () => { box.pick(i); if (side.offsetTop > g0.offsetTop + 40) side.scrollIntoView({ block: 'nearest' }); }, { class: 'node' + (p ? '' : ' empty') + (i.id === t.of && count > 1 ? ' main' : ''), 'data-m': i.id });
      if (p) b.style.setProperty('--shape', shape(p).toFixed(3)); b.append(p ? picture(p, '') : '', el('b', {}, i.name + (twice ? ' \u00d7 2' : '')), i.name2 ? el('span', { lang: D.lang2 }, i.name2) : '', i.tag ? el('small', {}, i.tag) : ''); nodes.set(i.id, b); stack.append(b);
    }
    if (t.note && g === count - 1) stack.append(el('p', { class: 'note' }, t.note));
    col.append(el('h3', {}, names[g] || 'Generation ' + (g + 1)), stack); return col;
  });
  const g0 = el('div', { class: 'gens', style: 'grid-template-columns:' + cols.map((_, g) => (g === genOf(t.of) - low && count > 1 ? 'minmax(0,1.4fr)' : 'minmax(0,1fr)')).join(' ') }, svg, cols);
  const draw = () => {
    const o = g0.getBoundingClientRect(), mark = now && line(now.id), parts = []; if (!o.width) return;
    const at = (id) => (nodes.get(id).querySelector('.pic') || nodes.get(id)).getBoundingClientRect();
    for (const i of items) for (const f of upOf(i.id)) if (nodes.has(f)) {
      const a = at(f), b = at(i.id), x = a.right - o.left, X = b.left - o.left, y = a.top + a.height / 2 - o.top, Y = b.top + b.height / 2 - o.top, h = (x + X) / 2, q = document.createElementNS(svg.namespaceURI, 'path');
      q.setAttribute('d', `M${x} ${y}C${h} ${y} ${h} ${Y} ${X} ${Y}`); if (mark?.has(f) && mark.has(i.id)) q.classList.add('lit'); parts.push(q);
    }
    svg.replaceChildren(...parts.sort((a, b) => a.classList.contains('lit') - b.classList.contains('lit')));
  };
  const box = el('section', { class: 'tree', 'data-t': t.of }), rest = () => items.filter(isOpen);
  const yes = btn('', () => { for (const i of rest()) if (i.tick) S.v['ok ' + i.id] = i.print; keep(); show(); }, { class: 'whole' });
  box.pick = (i) => {
    now = i; lastTree = box; for (const [id, b] of nodes) b.setAttribute('aria-pressed', String(id === i.id));
    const a = thing(i), pics = all(':scope > .pics', a)[0]; if (pics) all('.top', a)[0].after(pics); a.prepend(el('p', { class: 'which' }, names[genOf(i.id) - low] || 'Generation ' + (genOf(i.id) - low + 1))); side.replaceChildren(a); draw();
  };
  box.onpointerdown = () => (lastTree = box); box.items = items; box.t = t; box.now = () => now;
  box.paint = () => { const n = rest().filter((i) => i.tick).length; yes.hidden = n < 2; yes.textContent = 'All ' + n + ' look good'; };
  box.append(el('header', {}, el('h2', {}, main.name, main.name2 && el('span', { lang: D.lang2 }, main.name2)), yes), el('div', { class: 'treebody' }, g0, side));
  box.pick(items.find(isOpen) || main); box.paint(); new ResizeObserver(draw).observe(g0); return box;
}
function treePage(m, s, f) {
  m.append(el('h1', {}, part.name)); if (part.say) m.append(el('p', { class: 'intro' }, part.say));
  if (part.sections.length > 1) m.append(pressed(part.sections.map((x) => [x.id, x.name]), s.id, (k) => open(part, part.sections.find((x) => x.id === k))));
  if (s.intro) m.append(el('p', { class: 'intro' }, s.intro));
  const tags = [...new Set(s.trees.flatMap((t) => t.tags || []))], bar = el('div'), box = el('div'), count = el('p', { class: 'count' }), end = el('div', { id: 'end', style: 'height:1px' });
  const words = (t) => (t.words ||= t.all.map((id) => { const i = I.get(id); return i.id + ' ' + i.name + ' ' + (i.name2 || ''); }).join(' ').toLowerCase());
  const find = el('input', { type: 'search', class: 'findtree', placeholder: 'Find a name in the trees', 'aria-label': 'Find a name in the trees', value: f.find || '' }); find.oninput = () => { f.find = find.value.trim().toLowerCase(); f.with = ''; fill(); };
  function fill(quiet) {
    const chips = [], pick = (k, v) => { f[k] = v; fill(); };
    if (tags.length > 1) chips.push(pressed([['', 'Everything'], ...tags.map((t) => [t, t])], f.tag, (k) => pick('tag', k)));
    if (s.trees.length > 4) chips.push(pressed([['all', 'All'], ...(s.items.some(asks) ? [['open', 'Not looked at']] : []), ['said', 'My comments']], f.see, (k) => pick('see', k)));
    bar.replaceChildren(...chips);
    const list = s.trees.filter((t) => (!f.tag || (t.tags || []).includes(f.tag)) && (!f.with || t.all.includes(f.with)) && (!f.find || words(t).includes(f.find)) && (f.see === 'all' || t.all.some((id) => (f.see === 'open' ? isOpen : talked)(I.get(id)))));
    count.hidden = s.trees.length < 5 && !f.with && !f.tag; count.replaceChildren(list.length + ' of ' + s.trees.length + ' trees' + (f.with ? ', all with ' + I.get(f.with).name + ' ' : '')); if (f.with) count.append(btn('Show all trees', () => pick('with', ''), { class: 'small' }));
    box.replaceChildren(); box.after(end); queue = [...list]; add = (t) => box.append(tree(t)); if (!quiet) pos[spot()] = 0; more(6);
  }
  if (s.trees.length > 4) m.append(find); m.append(bar, count, box, end); fill(true);
}
function showTrees(i) {
  const s = treesWith.get(i.id)[0].home, p = D.parts.find((x) => x.sections.includes(s)); filter[s.key] = { see: 'all', tag: '', find: '', with: i.id }; pos[p.id + '/' + s.id] = 0; open(p, s);
  if (queue.length === 0) byId('end')?.remove(); scrollTo(0, 0);
}
const treeBox = (id) => all('.tree').find((b) => b.t.all.includes(id));
function visitTree(i, s) {
  const p = i.part; if (section !== s || !(treeBox(i.id) || queue.some((t) => t.all.includes(i.id)))) { filter[s.key] = { see: 'all', tag: '' }; open(p, s); }
  while (!treeBox(i.id) && queue.length) more(6);
  const b = treeBox(i.id); if (!b) return; b.pick(i); b.scrollIntoView({ block: 'start' }); all('.here').forEach((x) => x.classList.remove('here')); const n = all('.node', b).find((x) => x.dataset.m === i.id); n.classList.add('here'); setTimeout(() => n.classList.remove('here'), 2500);
}
function nextInTrees() {
  const done = (b) => b.items.find(isOpen), list = all('.tree'), k = Math.max(0, list.findIndex((b) => b.getBoundingClientRect().bottom > 160)); let b = list.slice(k).find(done);
  if (b === list[k] && done(b) === b?.now()) b = list[k].items.filter(isOpen).length > 1 ? b : list.slice(k + 1).find(done);
  if (b) { const open = b.items.filter(isOpen), at = open.indexOf(b.now()); b.pick(open[(at + 1) % open.length]); b.scrollIntoView({ block: 'start' }); return true; }
  const t = queue.find((t) => t.all.some((id) => isOpen(I.get(id)))); if (t) { visitTree(I.get(t.all.find((id) => isOpen(I.get(id)))), section); return true; }
}
function stepTree(d) {
  let b = lastTree, list = b.items.filter((i) => allPics(i).length), k = list.indexOf(at.i) + d;
  if (!list[k]) { if (d > 0 && !b.nextElementSibling) more(6); b = d > 0 ? b.nextElementSibling : b.previousElementSibling; if (!b?.items) return; list = b.items.filter((i) => allPics(i).length); k = d > 0 ? 0 : list.length - 1; }
  b.pick(list[k]); b.scrollIntoView({ block: 'start' }); large(list[k], Math.min(at.n, allPics(list[k]).length - 1));
}

// ---- one picture large, with pins
let at = null;
function large(i, n) {
  at = { i, n }; const list = allPics(i), p = list[n], stage = byId('stage'), mineHere = () => S.v['pins ' + i.id] || [];
  byId('big-title').textContent = i.name;
  byId('views').replaceChildren(...(list.length > 1 ? list.map((q, k) => btn(q.label || String(k + 1), () => large(i, k), { 'aria-pressed': String(k === n) })) : []));
  stage.className = isLong(p) ? 'long' : ''; stage.replaceChildren(p.src ? el('img', { src: M[p.src], alt: i.name + (p.label ? ', ' + p.label : ''), class: p.pixel ? 'pixel' : null, style: p.back ? 'background:' + p.back : null }) : el('span', { class: 'pic none' }));
  // a drawing (SVG) often has no size of its own, and would be shown with none
  const im = stage.firstChild; if (/^data:image\/svg/.test(im.src || '')) im.decode().then(() => { const r = im.naturalWidth / im.naturalHeight || 1; im.style.width = Math.round(Math.min(innerWidth * .8, innerHeight * .66 * r)) + 'px'; }, () => {});
  if (p.pixel) stage.firstChild.style.width = Math.min(8, Math.max(1, Math.floor(Math.min(innerWidth * .8 / p.w, innerHeight * .6 / p.h)))) * p.w + 'px';
  byId('aim').textContent = p.src ? 'Click the picture to point at something.' : 'There is no picture.';
  const label = p.label || String(n + 1);
  const draw = (focus) => {
    all('.pin', stage).forEach((x) => x.remove()); const rows = [];
    mineHere().forEach((q, k) => {
      if (q.p !== label) return; const no = rows.length + 1;
      const t = el('textarea', { value: q.t, rows: 1, 'aria-label': 'Comment on spot ' + no, placeholder: 'What should change here?' });
      t.oninput = () => { q.t = t.value.trim(); set('pins ' + i.id, mineHere()); };
      const b = btn(String(no), () => t.focus(), { class: 'pin', 'aria-label': 'Spot ' + no }); b.style.left = q.x + '%'; b.style.top = q.y + '%'; stage.append(b);
      rows.push(el('div', {}, el('b', {}, no + '.'), t, btn('Remove', () => { set('pins ' + i.id, mineHere().filter((_, j) => j !== k)); draw(); })));
    });
    byId('pins').replaceChildren(...rows); if (focus) all('#pins textarea').at(-1)?.focus();
  };
  stage.onclick = (e) => {
    if (!p.src || e.target.closest('.pin')) return; const r = stage.firstChild.getBoundingClientRect();
    set('pins ' + i.id, [...mineHere().filter((q) => q.t), { p: label, x: Math.round((e.clientX - r.left) / r.width * 100), y: Math.round((e.clientY - r.top) / r.height * 100), t: '' }]); draw(true);
  };
  draw(); if (!byId('big').open) byId('big').showModal();
}
function step(d) {
  if (section.trees) return stepTree(d);
  const list = section.items.filter((i) => allPics(i).length && (byId('i-' + i.id) || queue.includes(i))), k = list.indexOf(at.i) + d; if (!list[k]) return;
  while (!byId('i-' + list[k].id) && queue.length) more(); large(list[k], Math.min(at.n, allPics(list[k]).length - 1)); byId('i-' + list[k].id).scrollIntoView({ block: 'center' });
}
byId('prev').onclick = () => step(-1); byId('following').onclick = () => step(1); byId('shut').onclick = () => byId('big').close();
byId('big').onclick = (e) => { if (e.target === byId('big')) byId('big').close(); };
byId('big').onclose = () => { if (!at) return; const l = pins(at.i); set('pins ' + at.i.id, l); };
byId('big').onkeydown = (e) => { if (e.target.tagName === 'TEXTAREA' || !/^Arrow(Left|Right)$/.test(e.key)) return; const n = at.n + (e.key === 'ArrowRight' ? 1 : -1); if (allPics(at.i)[n]) large(at.i, n); else step(e.key === 'ArrowRight' ? 1 : -1); };

// ---- the text for the chat
const squeeze = (t, n = 150) => { t = t.replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n) + '\u2026' : t; };
const indent = (t) => t.replace(/\n/g, '\n     ');
const place = (i) => i.part.name + (i.part.sections.length > 1 ? ', ' + i.section.name : '') + ': ' + (i.cells ? squeeze(i.cells.join(' / ')) : i.name + (i.name2 ? ' / ' + i.name2 : ''));
function answer() {
  const L = [], items = [...I.values()], picks = items.filter(picked), says = items.filter((i) => talked(i) && !picked(i) && !isOld(i)), late = items.filter((i) => isOld(i) && !picked(i)), good = items.filter((i) => S.v['ok ' + i.id] && !says.includes(i));
  const words = (i, mark) => [S.v['about ' + i.id] && '   About: ' + S.v['about ' + i.id].join(', '), S.v['say ' + i.id] && '   ' + mark + ' ' + indent(S.v['say ' + i.id]),
    ...pins(i).map((p) => `   \u2192 At ${p.x}% from the left, ${p.y}% from the top${allPics(i).length > 1 ? ' of "' + p.p + '"' : ''}: ${indent(p.t)}`), !S.v['say ' + i.id] && !pins(i).length && S.v['about ' + i.id] && '   \u2192 (no words: look at it again)'].filter(Boolean);
  if (picks.length) L.push('Decided:', ...picks.flatMap((i) => [`- ${i.id} \u2192 ${picked(i)}: ${squeeze(i.options[picked(i)].text)} (${i.name})`, ...words(i, 'My comment:')]), '');
  if (says.length) L.push('Please change:', ...says.flatMap((i, n) => [`${n + 1}. [${i.id}] ${place(i)}${i.said ? ' (still not right, asked in round ' + i.said.at(-1).round + ')' : ''}${S.v['ok ' + i.id] ? ' (good apart from this)' : ''}`, ...words(i, '\u2192')]), '');
  if (late.length) L.push('Written before the last change, so maybe done already:', ...late.flatMap((i) => [`- [${i.id}] ${place(i)}`, ...words(i, '\u2192')]), '');
  if (S.v.any) L.push('Anything else:', '   ' + S.v.any.replace(/\n/g, '\n   '), '');
  if (good.length) for (const p of D.parts) { const l = good.filter((i) => i.part === p); if (l.length) L.push(`Looks good, ${p.name} (${l.length} of ${itemsOf(p).filter((i) => i.tick).length}): ${l.map((i) => i.id).join(' ')}`, ''); }
  const gone = Object.keys(S.v).filter((k) => /^(say|pins) /.test(k) && !I.has(k.slice(k.indexOf(' ') + 1))).flatMap((k) => [].concat(S.v[k]).map((x) => [k.slice(k.indexOf(' ') + 1), x.t ?? x])).filter(([, t]) => t);
  if (gone.length) L.push('About things that are no longer on the page:', ...gone.map(([id, t]) => `- [${id}] \u2192 ${indent(t)}`), '');
  const n = new Set([...picks, ...says, ...late, ...good]).size + (S.v.any ? 1 : 0) + gone.length;
  if (n) { const wait = items.filter(isOpen); if (wait.length) L.push('Not answered yet, so not a yes: ' + (wait.length > 30 ? wait.length + ' things' : wait.map((i) => i.id).join(' ')), ''); }
  return { n, text: n ? `${D.project}: my review\n(round ${D.round}, page ${D.code} of ${D.made})\n\n${L.join('\n').trim()}\n` : '' };
}
const flat = () => JSON.stringify(S.v);
const left = (p) => itemsOf(p).filter(isOpen).length;
function show() {
  const f = answer(); byId('answer').value = f.text;
  for (const id of ['answer', 'copy', 'clear']) byId(id).hidden = !f.n;
  byId('back').hidden = !S.past.length || f.n > 0; byId('next').hidden = ![...I.values()].some(isOpen);
  byId('hint').textContent = !kept ? 'This browser does not save answers. Copy before you close the page.' : f.n ? (S.copied === flat() ? 'Copied. Clear it once it is in the chat.' : f.n + ' to copy') : 'Nothing to copy yet.';
  all('[data-left]').forEach((e) => { const n = left(D.parts.find((p) => p.id === e.dataset.left)); e.textContent = n || '\u2713'; e.setAttribute('aria-label', n ? n + ' open' : 'all done'); });
  all('nav .go').forEach((b) => ((b.dataset.p || '') === (part?.id || '') ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  all('#main [data-i]').forEach((a) => paint(a, I.get(a.dataset.i)));
  all('#main [data-m]').forEach((b) => { const i = I.get(b.dataset.m); if (!i) return; b.classList.toggle('isgood', fine(i)); b.classList.toggle('issaid', talked(i)); });
  all('#main .tree').forEach((b) => b.paint?.());
}
byId('copy').onclick = async () => {
  const o = byId('answer'); o.focus(); o.select(); let done = false;
  try { done = document.execCommand('copy'); } catch {}
  try { await navigator.clipboard.writeText(o.value); done = true; } catch {}
  if (done) { S.copied = flat(); keep(); show(); } else byId('hint').textContent = 'The text is selected. Copy it now.';
};
function sure(title, text) {
  const d = byId('sure'), [no, yes] = all('button', d); all('h3', d)[0].textContent = title; all('p', d)[0].textContent = text; d.returnValue = '';
  no.onclick = () => d.close(''); yes.onclick = () => d.close('yes'); d.showModal(); no.focus();
  return new Promise((r) => d.addEventListener('close', () => r(d.returnValue === 'yes'), { once: true }));
}
byId('clear').onclick = async () => {
  if (!await sure('Clear everything?', (S.copied === flat() ? '' : 'You have not copied all of it yet. ') + 'Your answers, ticks and comments are taken off the page. Bring it back returns them.')) return;
  S.past = [...S.past, S.v].slice(-20); S.v = {}; S.copied = ''; keep(); open(part, section, { stay: true });
};
byId('back').onclick = () => { const p = S.past.pop(); if (!p) return; S.v = { ...p, ...S.v }; dropOld(); keep(); open(part, section, { stay: true }); };
byId('next').onclick = () => {
  if (section?.trees && nextInTrees()) return;
  const list = [...I.values()], from = all('#main [data-i]').find((a) => a.getBoundingClientRect().top > 100), k = from ? list.indexOf(I.get(from.dataset.i)) : section ? list.indexOf(section.items.at(-1)) + 1 : 0;
  const here = byId('main').querySelector('.here'), after = here ? Math.max(k, list.indexOf(I.get(here.dataset.i)) + 1) : k; const next = [...list.slice(after), ...list.slice(0, after)].find(isOpen);
  // first what stands in the first part, in its order
  const mine = R ? R.sections[0].items : [], now = mine.indexOf(I.get((here || from)?.dataset.i)), first = part === R ? [...mine.slice(now + (here ? 1 : 0)), ...mine].find(isOpen) : mine.find(isOpen);
  if (!first) return visit(next); if (part !== R) open(R); jump(first);
};

// ---- menu and search
const entry = (p) => btn(p ? p.name : 'Start', () => open(p), { class: 'go', 'data-p': p ? p.id : '' });
byId('parts').append(entry(null), ...groups.flatMap((g) => [el('h2', {}, g), ...D.parts.filter((p) => p.group === g).map((p) => { const b = entry(p); if (mine(p)) b.append(el('span', { class: 'left', 'data-left': p.id })); return b; })]));
byId('burger').onclick = () => byId('burger').setAttribute('aria-expanded', byId('burger').parentNode.classList.toggle('open'));
const bare = (h) => (h ? new DOMParser().parseFromString(h, 'text/html').body.textContent : '');
let index = null;
byId('find').oninput = () => {
  index ||= [...I.values()].map((i) => [i, [i.id, i.name, i.name2, i.text, i.text2, bare(i.html), i.why, ...(i.facts || []).flat(), ...(i.colors || []).flat(), ...(i.cells || []), ...(i.tags || []), ...Object.values(i.options || {}).map((o) => o.text)].join(' ').toLowerCase()]);
  const q = byId('find').value.trim().toLowerCase(), o = byId('found'); o.replaceChildren(); byId('parts').hidden = !!q; if (!q) return;
  const title = (i) => ((i.cells ? i.cells[0] : i.name) + '').toLowerCase().includes(q) || i.id.toLowerCase() === q;
  const hits = index.filter(([, t]) => t.includes(q)).map(([i]) => i).sort((a, b) => title(b) - title(a));
  o.append(...hits.slice(0, 40).map((i) => btn('', () => visit(i), { 'data-hit': i.id })), el('p', {}, hits.length ? (hits.length > 40 ? hits.length + ' found, here are 40.' : '') : 'Nothing found'));
  all('[data-hit]', o).forEach((b) => { const i = I.get(b.dataset.hit); b.append(squeeze(i.cells ? String(i.cells[0]) : i.name, 70), el('small', {}, i.part.name + (i.part.sections.length > 1 ? ', ' + i.section.name : ''))); });
};
function route() {
  const h = decodeURIComponent(location.hash.slice(1)); if (I.has(h)) return visit(I.get(h));
  const [p, s] = h.split('/'), P = D.parts.find((x) => x.id === p); open(P, P?.sections.find((x) => x.id === s), { quiet: true });
}
addEventListener('hashchange', route);
window.review = { data: D, items: I, open, visit, answer, large };
route();
