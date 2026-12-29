// Puffin Post, an invented platform game: carry the letters over the cliffs to the mailbox.
// The page plays it, and make.mjs uses the same rules to find out whether a level can be finished.
(() => {
const T = 32, ROWS = 15, W = 20, H = 28;
// Each digit is how high the cliff is there, 0 is the sea. over: ledges in the air [column, height, width]. letters and crabs: columns
const LEVELS = [
  { id: 1, name: 'First Delivery', sky: 'day', land: '3333333330033333334444440033333333333333', over: [], letters: [6, 14, 21, 29], crabs: [] },
  { id: 2, name: 'Crab Steps', sky: 'day', land: '3333333555555777777005555550044444433333', over: [], letters: [9, 16, 23, 31], crabs: [22, 30] },
  { id: 3, name: 'Hanging Garden', sky: 'day', land: '3333330000000000000004444400000000033333', over: [[8, 4, 3], [13, 6, 3], [18, 5, 2], [27, 5, 3], [32, 5, 2]], letters: [9, 14, 23, 28], crabs: [23] },
  { id: 4, name: 'The Long Gap', sky: 'dawn', land: '3333333334444440000055555500333333333333', over: [], letters: [7, 13, 22, 31], crabs: [31] },
  { id: 5, name: 'Night Post', sky: 'night', land: '4444440044400444005555500666600444444444', over: [], letters: [8, 14, 20, 26], crabs: [34] },
  { id: 6, name: 'The Lighthouse', sky: 'dawn', land: '3333333004444400555550066666000077777777', over: [[29, 7, 2]], letters: [10, 18, 25, 35], crabs: [18] },
];
// Sky above and below, sea, grass, rock, sun
const SKY = { day: ['#8fd3e8', '#e9f6e4', '#2b7fa3', '#4b8f5a', '#6d6a75', '#ffe27a'], dawn: ['#f7a58b', '#fde3b0', '#3b6f95', '#577f4c', '#7a5a62', '#fff1c4'], night: ['#1a2252', '#4b4a8c', '#16305c', '#2f6358', '#3c3a5c', '#f4f0d0'], storm: ['#3f5663', '#8ba3a3', '#24475a', '#476b52', '#4d5058', '#c9d6d2'] };
// What was changed after the first review
const RULES = { 1: { gravity: .38, jump: 9.6, run: 3.6, back: 'start' }, 2: { gravity: .62, jump: 10.6, run: 3.6, back: 'letter' } };
const level = (id, v) => { const l = structuredClone(LEVELS[id - 1]); if (v > 1 && id === 2) l.crabs = [24, 32]; return l; };
const top = (h) => (ROWS - h) * T, floor = (l, x) => (l.land[Math.floor(x / T)] ?? 0) * 1;

// One step of 1/60 second. p: { x, y, vy, ground }, x and y are the middle of the feet
function step(l, r, p, dir, jump) {
  let { x, y, vy, ground } = p; if (jump && ground) vy = -r.jump;
  const nx = Math.min(Math.max(x + dir * r.run, W / 2), l.land.length * T - W / 2), side = floor(l, nx + (dir * W) / 2); if (!side || y <= top(side) + .01) x = nx;
  const was = y; vy = Math.min(vy + r.gravity, 13); y += vy; ground = false;
  if (vy >= 0) for (const e of [x - W / 2 + 2, x, x + W / 2 - 2]) {
    const c = Math.floor(e / T); for (const t of [floor(l, e) ? top(floor(l, e)) : null, ...l.over.filter(([a, , n]) => c >= a && c < a + n).map(([, h]) => top(h))]) if (t != null && was <= t + .01 && y >= t) { y = t; vy = 0; ground = true; }
  }
  return { x, y, vy, ground };
}
const start = (l) => ({ x: 48, y: top(floor(l, 48)), vy: 0, ground: true }), goal = (l) => (l.land.length - 2) * T;

// Tries everything a player could do, a decision every 4 steps. Crabs are not counted
function explore(l, r) {
  let list = [start(l)], far = list[0]; const seen = new Set();
  while (list.length) {
    const next = [];
    for (const p of list) for (const [dir, jump] of p.ground ? [[1, 0], [1, 1], [0, 1], [-1, 0], [-1, 1]] : [[1, 0], [0, 0], [-1, 0]]) {
      let q = p; for (let n = 0; n < 4 && q.y < ROWS * T; n++) q = step(l, r, q, dir, jump && n === 0);
      if (q.y >= ROWS * T) continue; const k = `${Math.round(q.x / 4)},${Math.round(q.y / 4)},${Math.round(q.vy * 2)}`; if (seen.has(k)) continue; seen.add(k);
      if (q.ground && q.x > far.x) far = q; if (q.ground && q.x >= goal(l) - 20) return { done: true, x: q.x }; next.push(q);
    }
    list = next;
  }
  return { done: false, x: Math.round(far.x), y: far.y };
}
function jumpOf(r) { let y = 0, vy = -r.jump, n = 0, high = 0; do { vy = Math.min(vy + r.gravity, 13); y += vy; high = Math.max(high, -y); n++; } while (y < 0); return { high: (high / T).toFixed(1), air: (n / 60).toFixed(2), far: ((n * r.run) / T).toFixed(1) }; }

globalThis.Post = { T, ROWS, W, H, LEVELS, RULES, SKY, level, top, floor, step, start, goal, explore, jumpOf };
})();
