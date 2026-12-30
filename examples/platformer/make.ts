// Writes review/content.json and the list of screenshots for one state of the game: node make.ts 1   or   node make.ts 2
// It reads the game's own rules, and lets the computer look for a way through every level.
import { mkdirSync, writeFileSync } from 'node:fs';
await import('./app/game.js' as string);
type Level = { id: number; name: string; sky: string; letters: number[]; crabs: number[] };
type Rules = { gravity: number; jump: number; run: number; back: string };
type Way = { done: boolean; x: number; y: number };
type Game = { LEVELS: Level[]; RULES: Record<number, Rules>; SKY: Record<string, string[]>; level: (id: number, v: number) => Level; explore: (l: Level, r: Rules) => Way; jumpOf: (r: Rules) => { high: string; far: string; air: string } };
const v = +(process.argv[2] || 2), { LEVELS, RULES, SKY, level, explore, jumpOf } = (globalThis as unknown as { Post: Game }).Post, r = RULES[v]!, out = (f: string) => new URL('./review/' + f, import.meta.url); mkdirSync(out('sound/'), { recursive: true });
const tried = LEVELS.map((l) => explore(level(l.id, v), r)), jump = jumpOf(r), url = (q: string) => `../app/index.html?v=${v}&${q}`;
const WHO: [id: string, name: string, text: string][] = [['puffin', 'Puffin', 'You. He carries the post.'], ['gull', 'Gull', 'The letter thief. Above the cliffs from level 3 on.'], ['crab', 'Crab', 'Walks up and down. Touch him, and you go back.'], ['jelly', 'Jellyfish', 'Lives where you fall.'], ['seal', 'Seal', 'Sleeps in front of the lighthouse. Not in a level yet.']];
const inLevels = (f: (l: Level) => unknown) => { const l = LEVELS.filter(f).map((x) => x.id); return l.length === LEVELS.length ? 'all' : l.join(', '); };
const THINGS: [id: string, name: string, where: string][] = [['letter', 'Letter', 'all'], ['mailbox', 'Mailbox', 'all'], ['lighthouse', 'Lighthouse', '6'], ['cliff', 'Cliffs by day, at dawn, at night', 'all']];
writeFileSync(out('shots-levels.json'), JSON.stringify({ sizes: { level: [1280, 480] }, pages: [...LEVELS.map((l, n) => ({ id: 'L' + l.id, url: url(`still=1&level=${l.id}${tried[n]!.done ? '' : `&stuck=${Math.round(tried[n]!.x)},${tried[n]!.y}`}`), wait: 50 })), ...['night', 'storm'].map((k) => ({ id: 'look-' + k, url: url('still=1&level=5&look=' + k), wait: 50 }))] }));
writeFileSync(out('shots-who.json'), JSON.stringify({ sizes: { who: [480, 480] }, pages: [...WHO, ...THINGS].map(([id]) => ({ id, url: url('show=' + id), wait: 50 })) }));

// two jumps on the spot, and one while running
writeFileSync(out('shots-feel.json'), JSON.stringify({ sizes: { feel: [960, 480] }, films: [{ id: 'jump', url: url('level=1'), steps: [{ wait: 400 }, { key: ' ' }, { wait: 1100 }, { key: ' ' }, { wait: 1100 }, { key: 'ArrowRight', hold: 500 }, { wait: 400 }] }] }));

function sound(name: string, notes: [from: number, to: number, seconds: number][]) {
  const rate = 22050, all = notes.flatMap(([a, b, long]) => { let p = 0; return Array.from({ length: rate * long | 0 }, (_, n, k = n / (rate * long)) => { p += (a + (b - a) * k) / rate; return Math.round(9000 * (Math.sin(2 * Math.PI * p) + .3 * Math.sign(Math.sin(2 * Math.PI * p))) * (1 - k)); }); }), b = Buffer.alloc(44 + all.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + all.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(all.length * 2, 40); all.forEach((x, n) => b.writeInt16LE(x, 44 + n * 2)); writeFileSync(out(`sound/${name}.wav`), b);
}
sound('jump', [[260, 620, .18]]); sound('letter', [[780, 780, .08], [1170, 1170, .22]]); sound('splash', [[420, 60, .5]]); sound('delivered', [[523, 523, .12], [659, 659, .12], [784, 784, .12], [1047, 1047, .4]]);

const tick = true, pic = (f: string) => [{ src: `shots/${f}.png` }], turn = 'Your turn', now = 'The game as it is now', behind = 'Behind the game';
type Question = { id: string; name: string; text: string; options: Record<string, string | { text: string; pic: string }>; advice: string; why: string };
const decide: Question[] = [{ id: 'D2', name: 'How does level 5 look?', text: 'The game changes from day to night here.', options: { A: { text: 'A clear night', pic: 'shots/level/look-night.png' }, B: { text: 'A storm', pic: 'shots/level/look-storm.png' } }, advice: 'A', why: 'The letters are easier to see, and the storm could be kept for the end.' }];
if (v === 1) decide.unshift({ id: 'D1', name: 'Where do you start again after a fall?', text: 'Now: at the start of the level.', options: { A: 'At the last letter you picked up', B: 'At the start, as now' }, advice: 'A', why: 'One late mistake should not cost the whole level.' });
const parts = [
  { id: 'decide', name: 'Decide', group: turn, say: 'What only you can decide.', items: decide },
  { id: 'levels', name: 'Levels', holds: 'screens', group: turn, say: 'The computer played each of them, without the crabs.', items: LEVELS.map((l, n) => ({ id: 'L' + l.id, name: `${l.id}. ${l.name}`, tick, pics: pic('level/L' + l.id), facts: [['Letters', l.letters.length], ['Can be finished', tried[n]!.done ? 'yes' : 'no']], links: [{ label: 'Play it', href: `../app/index.html?level=${l.id}&v=${v}` }] })) },
  { id: 'who', name: 'Who you meet', group: turn, say: 'Everybody in the game.', layout: 'grid', items: WHO.map(([id, name, text]) => ({ id: 'C-' + id, name, text, tick, pics: pic('who/' + id) })) },
  { id: 'feel', name: 'How it feels', group: turn, say: 'Play a level first: arrow keys, and space to jump.', items: [{ id: 'J-jump', name: 'The jump', text: 'The same in all levels.', tick, facts: [['Height', jump.high + ' blocks'], ['Reach', jump.far + ' blocks'], ['In the air', jump.air + ' seconds']], videos: [{ label: 'Two jumps, and a few steps', src: 'shots/feel/jump.mp4' }], links: [{ label: 'Try it', href: `../app/index.html?level=1&v=${v}` }] }] },
  { id: 'sound', name: 'Sound', group: turn, say: 'Press play.', items: [['jump', 'Jump'], ['letter', 'A letter'], ['splash', 'Into the sea'], ['delivered', 'Delivered']].map(([k, name]) => ({ id: 'S-' + k, name, tick, sounds: [{ label: 'Play', src: `sound/${k}.wav` }] })) },
  { id: 'guide', name: 'Guide', group: now, say: 'How the game works, in the order you meet it.', items: [
    { id: 'G1', name: 'A delivery', text: 'You are a puffin with a bag of letters. Pick up every letter, then go to the red mailbox. It opens only when no letter is left.', pics: pic('level/L1') },
    { id: 'G2', name: 'Over the sea', text: `Space jumps. ${r.back === 'letter' ? 'Whoever falls into the sea starts again at the last letter.' : 'Whoever falls into the sea starts again at the beginning, with the letters found so far.'}`, pics: pic('level/L3') },
    { id: 'G3', name: 'Crabs', text: 'They walk a few steps up and down. Touching one is like falling. They can’t be beaten, only jumped over.', pics: pic('level/L2') }] },
  { id: 'look', name: 'Look', group: now, say: 'Three times of day. Everything is painted with these colors.', items: ([['day', 'Day', 1], ['dawn', 'Dawn', 4], ['night', 'Night', 5]] as const).map(([k, name, l]) => ({ id: 'K-' + k, name, text: 'Levels ' + LEVELS.filter((x) => x.sky === k).map((x) => x.id).join(', '), colors: ['Sky, above', 'Sky, below', 'Sea', 'Grass', 'Rock', k === 'night' ? 'Moon' : 'Sun'].map((n, i) => [n, SKY[k]![i]]), pics: pic('level/L' + l) })) },
  { id: 'assets', name: 'Assets', group: now, say: `All ${WHO.length + THINGS.length} drawings: ${WHO.length} animals and ${THINGS.length} things.`, sections: [
    { id: 'things', name: 'Things', layout: 'grid', items: THINGS.map(([id, name, where]) => ({ id: 'A-' + id, name, pics: pic('who/' + id), facts: [['In levels', where]] })) },
    { id: 'animals', name: 'Animals', layout: 'grid', items: WHO.map(([id, name]) => ({ id: 'A-' + id, name, pics: pic('who/' + id), facts: [['In levels', { puffin: 'all', gull: inLevels((l) => l.id > 2), crab: inLevels((l) => l.crabs.length), jelly: '3, 5', seal: 'none yet' }[id]!]] })) }] },
  { id: 'rules', name: 'Numbers', group: now, say: 'Every number that you can feel.', cols: ['What', 'Now'], items: [['gravity', 'Pull to the ground', r.gravity], ['push', 'Push of a jump', r.jump], ['run', 'Running', r.run]].map(([k, a, b]) => ({ id: 'R-' + k, cells: [a, String(b)] })) },
  { id: 'plans', name: 'Plans', group: behind, say: 'Where we are and what is next.', file: '../docs/plan.md' },
  { id: 'decisions', name: 'Decisions', group: behind, say: 'What was decided, and why.', file: '../docs/decisions.md' },
  { id: 'docs', name: 'Documents', group: behind, say: 'The idea of the game, and how it speaks.', sections: [{ id: 'design', name: 'Design', file: '../docs/design.md' }, { id: 'style', name: 'Style', file: '../docs/style.md' }] },
];
writeFileSync(out('content.json'), JSON.stringify({ project: 'Puffin Post', id: 'example-platformer', theme: { accent: '#f2762e', mode: 'light' }, leftOut: [
  { what: 'A map of the way', why: 'There is only one: the levels come one after the other, as under Levels', part: 'flow' }, { what: 'Icons', why: 'The game has none yet', part: 'icons' }, { what: 'Texts', why: 'Nobody speaks. The few words on the screen are in the pictures of the levels', part: 'words' }], parts }, null, 1) + '\n');
console.log('can be finished:', tried.map((t, n) => `${n + 1} ${t.done ? 'yes' : 'NO'}`).join(', '));
