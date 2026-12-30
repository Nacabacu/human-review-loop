// Lays out a flow. The first way out of a step is the normal path and stays on one line; the others branch off below.
// Ways back are dashed. Lines run through the gaps between the columns, never through a step.
import { items, squeeze, type Item, type Section } from './model.ts';

type Node = { id: string; name: string; item: Item; away: boolean; kind: string; pic?: Item['pics'] };
type How = 'near' | 'below' | 'straight' | 'branch' | 'join' | 'above';
type Edge = { a: Node; b: Node; t: string; back?: boolean; l1: number; l2: number; r1: number; r2: number; how: How; lane: number; P: [number, number][]; x: number; y: number; wide?: boolean; under?: boolean };
export type FlowMap = { w: number; h: number; nodes: { node: Node; x: number; y: number; w: number; h: number }[]; paths: { d: string; back: boolean }[]; texts: { x: number; y: number; t: string }[] };
const W = 146, GAP = 112, V = 38, TALL = 176, LOW = 72, PAD = 22, LANE = 26;

export function layout(s: Section): FlowMap {
  const known = new Map(s.items.map((i): [string, Node] => [i.id, { id: i.id, name: i.name, item: i, away: false, kind: i.kind || 'step', pic: i.pics }])), nodes = [...known.values()], edges: Edge[] = [];
  for (const i of s.items) for (const n of i.next || []) {
    let b = known.get(n.to); if (!b) { const o = items.get(n.to)!; b = { id: `${i.id}>${n.to}`, name: 'Go on: ' + o.section.name, item: o, away: true, kind: 'away' }; nodes.push(b); }
    edges.push({ a: known.get(i.id)!, b, t: n.label || '' } as Edge);
  }
  const out = new Map(nodes.map((i) => [i, edges.filter((e) => e.a === i)])), state = new Map<Node, 1 | 2>(), order: Node[] = [];
  const walk = (i: Node) => { state.set(i, 1); for (const e of out.get(i)!) { if (state.get(e.b) === 1) e.back = true; else if (!state.has(e.b)) walk(e.b); } state.set(i, 2); order.unshift(i); };
  const starts = nodes.filter((i) => i.kind === 'start'); for (const i of [...(starts.length ? starts : [nodes[0]!]), ...nodes]) if (!state.has(i)) walk(i);
  const level = new Map(nodes.map((i) => [i, 0])), on = (i: Node) => out.get(i)!.filter((e) => !e.back);
  for (const i of order) for (const e of on(i)) level.set(e.b, Math.max(level.get(e.b)!, level.get(i)! + 1));

  // rows: a chain of steps takes the nearest row that is free along its whole length
  const row = new Map<Node, number>(), taken = new Set<string>(), at = new Set<string>();
  const put = (i: Node, from: number | null, near: number) => {
    const c = [i]; let join: Node | null = null; for (;;) { const e = on(c.at(-1)!)[0]; if (!e) break; if (row.has(e.b)) { join = e.b; break; } c.push(e.b); }
    const lo = from == null ? level.get(i)! : from + 1, hi = Math.max(level.get(c.at(-1)!)!, join ? level.get(join)! - 1 : 0), free = (r: number) => { for (let l = lo; l <= hi; l++) if (taken.has(l + ',' + r)) return false; return true; };
    let r = near; while (!free(r)) r++; for (let l = lo; l <= hi; l++) taken.add(l + ',' + r);
    for (const x of c) { row.set(x, r); at.add(level.get(x) + ',' + r); }
  };
  const first = starts[0] || nodes[0]!; put(first, null, 0);
  for (const i of order) { if (!row.has(i)) put(i, null, 1); for (const e of on(i)) if (!row.has(e.b)) put(e.b, level.get(i)!, Math.max(1, row.get(i)!)); }
  const tall = (i: Node) => (i.pic?.some((p) => p.src) ? TALL : LOW), rows = Math.max(...row.values()) + 1, high = Array.from({ length: rows }, (_, r) => Math.max(LOW, ...nodes.filter((i) => row.get(i) === r).map(tall)));
  const clear = (r: number, l1: number, l2: number) => { for (let l = l1 + 1; l < l2; l++) if (at.has(l + ',' + r)) return false; return true; };
  for (const e of edges) {
    e.l1 = level.get(e.a)!; e.l2 = level.get(e.b)!; e.r1 = row.get(e.a)!; e.r2 = row.get(e.b)!;
    e.how = e.back ? (e.l1 - e.l2 === 1 ? 'near' : 'below') : e.r1 === e.r2 && clear(e.r1, e.l1, e.l2) ? 'straight' : e.r1 !== e.r2 && clear(e.r2, e.l1, e.l2) ? 'branch' : e.r1 !== e.r2 && clear(e.r1, e.l1, e.l2) ? 'join' : 'above';
  }
  const lanes = (how: How) => {
    const used: [number, number][][] = [];
    for (const e of edges.filter((x) => x.how === how).sort((a, b) => Math.abs(a.l1 - a.l2) - Math.abs(b.l1 - b.l2))) { const lo = Math.min(e.l1, e.l2) - .5, hi = Math.max(e.l1, e.l2) + .5; let k = 0; while (used[k]?.some(([a, b]) => lo < b && hi > a)) k++; (used[k] ||= []).push([lo, hi]); e.lane = k; }
    return used.length;
  };
  const up = lanes('above'), down = lanes('below'), top = PAD + up * LANE, mid = high.map((_, r) => top + high.slice(0, r).reduce((a, b) => a + b + V, 0) + high[r]! / 2), foot = top + high.reduce((a, b) => a + b + V, 0) - V, X = (l: number) => PAD + l * (W + GAP);
  const round = (P: [number, number][]) => P.map(([x, y], k) => {
    if (!k) return `M${x} ${y}`; if (k === P.length - 1) return `L${x} ${y}`;
    const cut = ([u, v]: [number, number]) => { const d = Math.hypot(u - x, v - y), q = Math.min(9, d / 2) / (d || 1); return `${x + (u - x) * q} ${y + (v - y) * q}`; };
    return `L${cut(P[k - 1]!)}Q${x} ${y} ${cut(P[k + 1]!)}`;
  }).join('');
  for (const e of edges) {
    const r = X(e.l1) + W, y1 = mid[e.r1]!, y2 = mid[e.r2]!, x2 = X(e.l2), end = x2 + W, half = (GAP + 14) / 2, x = X(e.l1);
    if (e.how === 'straight') { e.P = [[r, y1], [x2 - 4, y1]]; e.x = r + half; e.y = y1; }
    if (e.how === 'branch') { e.P = [[r, y1], [r + 16, y1], [r + 16, y2], [x2 - 4, y2]]; e.x = r + half; e.y = y2; }
    if (e.how === 'join') { e.P = [[r, y1], [x2 - 16, y1], [x2 - 16, y2], [x2 - 4, y2]]; e.x = x2 - GAP + half - 14; e.y = y1; }
    if (e.how === 'above') { const y = PAD + (up - 1 - e.lane) * LANE + 8, u = r + 24 + e.lane * 5, v = x2 - 24 - e.lane * 5; e.P = [[r, y1], [u, y1], [u, y], [v, y], [v, y2], [x2 - 4, y2]]; e.x = (u + v) / 2; e.y = y; e.wide = true; }
    if (e.how === 'near') { e.P = e.r1 === e.r2 ? [[x, y1 + 20], [end + 4, y1 + 20]] : [[x, y1 + 20], [end + 30, y1 + 20], [end + 30, y2 + 20], [end + 4, y2 + 20]]; e.x = end + half; e.y = y1 + 20; e.under = true; }
    if (e.how === 'below') { const y = foot + 22 + e.lane * LANE, u = x - 24 - e.lane * 5, v = end + 30 + e.lane * 5; e.P = [[x, y1 + 20], [u, y1 + 20], [u, y], [v, y], [v, y2 + 20], [end + 4, y2 + 20]]; e.x = e.a === e.b ? x + W / 2 : (u + v) / 2; e.y = y; e.wide = true; }
  }
  const texts = edges.filter((e) => e.t).flatMap((e) => {
    if (e.wide) return [{ x: e.x, y: e.y + 4, t: squeeze(e.t, 40) }];
    let one = '', other = ''; for (const word of e.t.split(/\s+/)) { if (other || (one && `${one} ${word}`.trim().length > 14)) other = `${other} ${word}`.trim(); else one = `${one} ${word}`.trim(); }
    return other ? [{ x: e.x, y: e.y + (e.under ? 16 : -22), t: squeeze(one, 16) }, { x: e.x, y: e.y + (e.under ? 31 : -7), t: squeeze(other, 16) }] : [{ x: e.x, y: e.y + (e.under ? 16 : -7), t: squeeze(one, 16) }];
  });
  return {
    w: PAD * 2 + (Math.max(...level.values()) + 1) * (W + GAP) - GAP, h: foot + PAD + down * LANE, texts, paths: edges.map((e) => ({ d: round(e.P), back: !!e.back })),
    nodes: nodes.map((node) => ({ node, x: X(level.get(node)!), y: mid[row.get(node)!]! - tall(node) / 2, w: W, h: tall(node) })),
  };
}

export type Out = { to: Item; label: string; back: boolean; away: boolean };
export type Stop = { i: Item; side: boolean; outs: Out[] };
/** The same flow as a list from top to bottom: the normal path, and under each step what branches off there. */
export function stops(s: Section): Stop[] {
  const here = new Map(s.items.map((i) => [i.id, i])), done = new Set<string>(), out: Stop[] = [], next = (i: Item) => (i.next || []).map((n) => here.get(n.to)).filter((x): x is Item => !!x);
  const walk = (from: Item, side: boolean) => {
    const path: Item[] = []; for (let i: Item | undefined = from; i && !done.has(i.id); i = next(i)[0]) { done.add(i.id); path.push(i); }
    for (const i of path) { out.push({ i, side, outs: [] }); for (const n of next(i).slice(1)) if (!done.has(n.id)) walk(n, true); }
  };
  for (const i of [...s.items.filter((x) => x.kind === 'start'), ...s.items]) if (!done.has(i.id)) walk(i, out.length > 0);
  const at = new Map(out.map((x, n) => [x.i.id, n]));
  out.forEach((x, n) => { const l = x.i.next || []; x.outs = l.filter((w) => w.label || l.length > 1 || at.get(w.to) !== n + 1).map((w) => ({ to: items.get(w.to)!, label: w.label || '', away: !here.has(w.to), back: here.has(w.to) && at.get(w.to)! <= n })); });
  return out;
}
