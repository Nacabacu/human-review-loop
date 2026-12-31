// What was approved, and what was asked for, over several rounds. node --test tests/loop.test.ts
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, utimesSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import type { Item, PageData } from '../skills/human-review-loop/scripts/types.ts';
import { png, project, type Color, type Project } from './project.ts';

const RED: Color = [200, 30, 30], BLUE: Color = [30, 30, 200], GREEN: Color = [30, 160, 30], WHITE: Color = [255, 255, 255];
const ASK = 'Please change:\n1. [newt] P: Newt\n   About: Picture\n   → too sad\n     \n     and too small\n   → At 25% from the left, 40% from the top: eyes\n';

class Review {
  p: Project; out = ''; data!: PageData; on!: Record<string, Item>; first: string[] = []; more: object[] = [];
  items: any[] = [{ id: 'D1', name: 'Which (one)?', options: { A: 'This', B: 'That' }, advice: 'A' },
    { id: 'frog', name: 'Frog', text: 'Hops.', tick: true, facts: [['Cost', 1]], pics: [{ label: 'Before', src: 'old.png' }, { label: 'After', src: 'a.png' }] },
    { id: 'newt', name: 'Newt', tick: true, pics: ['b.png'] }];
  constructor(p: Project) { this.p = p; p.file('old.png', png(RED)); p.file('a.png', png(BLUE)); p.file('b.png', png(BLUE)); }
  get frog() { return this.items.find((i) => i.id === 'frog'); }
  write() { this.p.write({ project: 'T', parts: [{ id: 'p', name: 'P', items: this.items }, ...this.more] }); }
  async build() {
    this.write(); const { code, out } = await this.p.run('build.ts'); assert.equal(code, 0, out); this.out = out;
    this.data = JSON.parse(readFileSync(join(this.p.d, 'human-review.html'), 'utf8').match(/id="data">(.*?)<\/script>/s)![1]!);
    this.on = Object.fromEntries(this.data.parts.flatMap((p) => p.sections.flatMap((s) => s.items)).map((i) => [i.id, i])); const a = this.data.parts[0]!; this.first = a.id === 'this-round' ? a.sections[0]!.refs! : [];
  }
  async say(body: string, code = this.data.code) { const r = await this.p.pipe(`T: my review\n(round 1, page ${code} of 1 May 2026, 10:00)\n\n${body}`); assert.equal(r.code, 0, r.out); return r.out; }
  async do(...a: string[]) { const r = await this.p.run('answer.ts', ...a); assert.equal(r.code, 0, r.out); return r.out; }
  file(name: string) { return JSON.parse(readFileSync(join(this.p.d, name), 'utf8')); }
  has(name: string) { return existsSync(join(this.p.d, name)); }
  async approve() { await this.build(); await this.say('Looks good, P (1 of 2): frog\n'); await this.build(); }
}
const review = (work: (r: Review) => Promise<void>) => project((p) => work(new Review(p)));
const labels = (i: Item) => i.pics!.map((p) => p.label);

describe('what was approved is protected', { concurrency: 4 }, () => {
  it('nothing new without an answer', review(async (r) => { await r.build(); assert.deepEqual(r.first, []); assert.equal(r.data.news, ''); assert.equal(r.data.round, 1); assert.ok(!r.has('approved.json')); }));
  it('approved and unchanged is not asked again', review(async (r) => { await r.approve(); assert.ok(!r.on.frog!.tick); assert.equal(r.on.frog!.yes, 1); assert.deepEqual(r.first, []); assert.match(r.data.news, /1 thing you approved is unchanged/); assert.ok(r.on.newt!.tick); }));
  it('a changed picture is reopened, even without its tick', review(async (r) => {
    await r.approve(); r.p.file('a.png', png(GREEN)); delete r.frog.tick; await r.build();
    assert.deepEqual(r.first, ['frog']); assert.deepEqual(r.on.frog!.lost!.what, ['picture']); assert.ok(r.on.frog!.tick); assert.deepEqual(labels(r.on.frog!).slice(0, 2), ['You approved this', 'Now']); assert.match(r.out, /frog: the person approved this in round 1, and it has changed/);
  }));
  it('going back to the old picture is a change', review(async (r) => { await r.approve(); r.frog.pics[1].src = 'old.png'; await r.build(); assert.deepEqual(r.first, ['frog']); r.frog.pics = ['old.png']; await r.build(); assert.deepEqual(r.first, ['frog']); }));
  it('leaving out the picture of before is no change', review(async (r) => {
    await r.approve(); for (const pics of [['a.png'], [{ label: 'After', src: 'a.png' }], [{ label: 'Was', src: 'old.png' }, { label: 'Is', src: 'a.png' }]]) { r.frog.pics = pics; await r.build(); assert.deepEqual(r.first, [], JSON.stringify(pics)); }
  }));
  it('words and numbers', review(async (r) => { await r.approve(); Object.assign(r.frog, { name: 'Toad', facts: [['Cost', 2]] }); await r.build(); assert.deepEqual(r.on.frog!.lost!.what, ['name', 'numbers']); assert.deepEqual(r.on.frog!.lost!.was, ['Frog', 'Cost: 1']); }));
  it('advice and tags are no change', review(async (r) => { await r.approve(); Object.assign(r.frog, { tag: 'New', tags: ['x'] }); await r.build(); assert.deepEqual(r.first, []); }));
  it('something approved is gone', review(async (r) => {
    await r.approve(); r.items.splice(1, 1); await r.build(); assert.deepEqual(r.first, ['frog']); assert.equal(r.on.frog!.lost!.gone, 1); assert.equal(r.on.frog!.pics!.length, 1); assert.match(r.out, /not on the page any more/);
    await r.say('Looks good, Look here first (1 of 1): frog\n'); await r.build(); assert.deepEqual(r.first, []); assert.deepEqual(r.file('approved.json'), {});
  }));
  it('a reason counts once', review(async (r) => {
    await r.approve(); r.frog.text = 'Jumps.'; await r.do('--also', 'frog', 'Asked for with D1'); await r.build(); assert.equal(r.on.frog!.lost!.why, 'Asked for with D1'); assert.ok(!r.out.includes('has changed since ('));
    await r.say('Looks good, P (1 of 2): frog\n'); r.frog.text = 'Flies.'; await r.build(); assert.equal(r.on.frog!.lost!.why, ''); assert.ok(r.out.includes('has changed since (text)'));
  }));
  it('a yes to the change counts', review(async (r) => { await r.approve(); r.p.file('a.png', png(GREEN)); await r.build(); await r.say('Looks good, P (1 of 2): frog\n'); await r.build(); assert.deepEqual(r.first, []); assert.equal(r.on.frog!.yes, 2); }));
  it('a yes to an older page does not count', review(async (r) => {
    await r.build(); r.p.file('a.png', png(GREEN)); assert.match(await r.say('Looks good, P (1 of 2): frog newt\n'), /frog is not as it was/); assert.deepEqual(Object.keys(r.file('approved.json')), ['newt']); await r.build(); assert.ok(r.on.frog!.tick);
  }));
  it('nor one to a page nobody knows', review(async (r) => { await r.build(); assert.match(await r.say('Looks good, P (1 of 2): frog\n', 'abcdef'), /not remembered/); assert.deepEqual(r.file('approved.json'), {}); }));
  it('the text of an older version of the page', review(async (r) => { await r.build(); const { code, out } = await r.p.pipe('T: my review\n(page of 1 May 2026, 10:00)\n\nLooks good, P (1 of 2): frog\n'); assert.equal(code, 0); assert.match(out, /does not name its page/); assert.ok('frog' in r.file('approved.json')); }));
  it('a sound made again is the same sound', review(async (r) => {
    const box = (k: string, b: Buffer) => { const n = Buffer.alloc(4); n.writeUInt32BE(b.length + 8); return Buffer.concat([n, Buffer.from(k), b]); }, sound = (time: string, what: string) => Buffer.concat([box('ftyp', Buffer.from('M4A ')), box('moov', Buffer.from(time)), box('mdat', Buffer.from(what))]);
    r.frog.sounds = [{ label: 'Play', src: 's.m4a' }]; r.p.file('s.m4a', sound('monday', 'croak')); await r.approve();
    r.p.file('s.m4a', sound('friday', 'croak')); await r.build(); assert.deepEqual(r.first, []); r.p.file('s.m4a', sound('friday', 'moo')); await r.build(); assert.deepEqual(r.on.frog!.lost!.what, ['sound']);
  }));
  it('a new picture among several is not compared with an unrelated old one', review(async (r) => {
    await r.approve(); r.p.file('c.png', png(GREEN)); r.frog.pics.push({ label: 'From behind', src: 'c.png' }); await r.build(); assert.deepEqual(r.first, ['frog']); assert.deepEqual(labels(r.on.frog!), ['From behind', 'Before', 'After']);
  }));
  it('a film that has changed stands beside the kept one', review(async (r) => {
    r.p.file('hop.mp4', 'one'); r.frog.videos = [{ label: 'Hop', src: 'hop.mp4' }]; await r.approve(); r.p.file('hop.mp4', 'two'); await r.build(); assert.deepEqual(r.first, ['frog']); assert.deepEqual(r.on.frog!.lost!.what, ['film']); assert.deepEqual(r.on.frog!.videos!.map((v) => [v.label, v.pair, !!v.now]), [['You approved this', '', false], ['Now', '', true]]);
  }));
  it('another picture of the screen is no change of its texts', review(async (r) => {
    const rows = [{ id: 'T1', cells: ['Hop now'], tick: true }], table = { id: 'w', name: 'W', cols: ['Text'], items: rows, seen: 'seen.json' }; r.p.file('seen.json', JSON.stringify([{ pic: 'c.png', name: 'Pond', words: ['Hop now'], at: [[5, 5, 20, 5]] }])); r.p.file('c.png', png(GREEN));
    const hand = { id: 'h', name: 'H', cols: ['Text'], items: [{ id: 'H1', cells: ['Stay'], tick: true, pics: ['c.png'], at: [5, 5, 20, 5] }] }; r.more = [table, hand]; await r.build(); assert.deepEqual(r.on.T1!.at, [[5, 5, 20, 5]]);
    await r.say('Looks good, W (1 of 1): T1\n\nLooks good, H (1 of 1): H1\n'); await r.build(); assert.deepEqual([r.on.T1!.yes, r.on.H1!.yes], [1, 1]); const was = [r.on.T1!.print, r.on.H1!.print]; r.p.file('c.png', png([1, 2, 200])); await r.build(); assert.deepEqual(r.first, []); assert.deepEqual([r.on.T1!.print, r.on.H1!.print], was);
    rows[0]!.cells = ['Hop now!']; await r.build(); assert.deepEqual(r.first, ['T1']);
  }));
  it('the picture of now is marked', review(async (r) => {
    r.frog.pics = [{ label: 'Sketch', src: 's.svg' }, { label: 'After', src: 'f.svg' }]; r.p.file('s.svg', '<svg/>'); r.p.file('f.svg', '<svg>1</svg>'); await r.approve();
    r.p.file('f.svg', '<svg>2</svg>'); await r.build(); assert.deepEqual(r.on.frog!.pics!.filter((p) => p.now).map((p) => p.label), ['Now']);
  }));
  it('edges that are drawn a little differently', review(async (r) => {
    const big = (dots: number, by: number) => r.p.file('edge.png', png([100, 100, 100], { w: 800, h: 1000, paint: (x, y) => (y < dots && x === 9 * y ? [100 + by, 100 + by, 100 + by] : undefined) }));
    r.frog.pics = ['edge.png']; big(0, 0); await r.approve(); for (const [dots, by, first] of [[60, 55, []], [60, 120, ['frog']], [85, 55, ['frog']]] as const) { big(dots, by); await r.build(); assert.deepEqual(r.first, first, `${dots} ${by}`); }
  }));
  it('a difference nobody sees', review(async (r) => {
    await r.approve(); r.p.file('a.png', png(BLUE, { note: 'another day' })); await r.build(); assert.deepEqual(r.first, []); r.p.file('a.png', png([33, 33, 203])); await r.build(); assert.deepEqual(r.first, []);
    r.p.file('a.png', png(BLUE, { paint: (x, y) => (y * 40 + x < 60 ? WHITE : undefined) })); await r.build(); assert.deepEqual(r.first, ['frog']);
  }));
  it('colors are compared', review(async (r) => {
    r.frog.colors = [['Skin', '#336699']]; await r.approve(); r.frog.colors = [['Skin', '#336698']]; await r.build(); assert.deepEqual(r.on.frog!.lost!.what, ['colors']);
    r.frog.colors = [['Skin', 'blue']]; r.write(); const { code, out } = await r.p.run('build.ts'); assert.equal(code, 1); assert.match(out, /"colors" is a list/);
  }));
  it('a comment ends an approval', review(async (r) => { await r.approve(); await r.say('Please change:\n1. [frog] P: Frog\n   → bigger\n'); assert.deepEqual(r.file('approved.json'), {}); assert.ok(r.has(r.file('rounds/2.json').asks[0].approved.pics[1].file)); }));
});

describe('what was asked for comes back only when there is something to judge', { concurrency: 4 }, () => {
  it('the whole loop', review(async (r) => {
    await r.build(); await r.say(`Decided:\n- D1 → B: That (Which (one)?)\n   My comment: only at night\n\n${ASK}\nAnything else:\n   More music\n   Please change:\n\nNot answered yet, so not a yes: frog\n`);
    const asks = Object.fromEntries(r.file('rounds/1.json').asks.map((a: any) => [a.id, a])); assert.deepEqual(asks.D1.said, ['B: That', 'only at night']); assert.equal(asks.D1.name, 'Which (one)?');
    assert.deepEqual(asks.newt.said, ['About: Picture', 'too sad\n\nand too small', 'At 25% from the left, 40% from the top: eyes']); assert.deepEqual(asks['any-1'].said, ['More music\nPlease change:']);
    await r.build(); assert.match(r.out, /newt: asked in round 1, and nothing says what was done/); assert.match(r.out, /D1: answered in round 1, and still a question/);
    r.items.shift(); r.p.file('b.png', png(GREEN)); await r.do('--did', 'newt', 'Happier', '--did', 'D1', 'Only at night', '--see', 'D1', 'frog', '--not-done', 'any-1', 'No money', '--unchecked', 'sound'); await r.build();
    assert.deepEqual(r.first, ['any-1', 'newt', 'frog']); assert.ok(!r.on.D1); assert.deepEqual(r.on.frog!.said![0]!.words, ['B: That', 'only at night']); assert.equal(r.data.news, 'You asked for 3 things: 2 done, 1 not done. Not checked: sound.'); assert.deepEqual(labels(r.on.newt!), ['When you wrote this', 'Now']); assert.deepEqual(r.on.newt!.pics!.map((p) => p.pins), [[[25, 40, 1]], undefined]); assert.ok(!r.out.includes('nothing says'));
    // the person closes two and sends one back
    await r.say('Please change:\n1. [newt] P: Newt (still not right, asked in round 1)\n   → still sad\n\nLooks good, Look here first (2 of 2): any-1 D1\n'); await r.do('--did', 'newt', 'Smiles'); await r.build();
    assert.deepEqual(r.first, ['newt']); assert.deepEqual(r.on.newt!.said!.map((x) => [x.words.at(-1), x.spots]), [['too sad\n\nand too small', [{ n: 1, t: 'eyes' }]], ['still sad', undefined]]); assert.deepEqual(r.on.newt!.said!.map((x) => x.pic?.pins), [[[25, 40, 1]], undefined]); assert.match(r.out, /asked for 2 times/); assert.equal(r.file('rounds/1.json').asks[0].closed.how, 'accepted');
    await r.say('Looks good, P (1 of 2): newt\n'); await r.build(); assert.deepEqual(r.first, []); assert.equal(r.on.newt!.yes, 3);
  }));
  it('a decision shows all of its result', review(async (r) => {
    await r.build(); await r.say('Decided:\n- D1 → B: That (Which (one)?)\n'); r.items.shift(); r.p.file('b.png', png(GREEN)); r.p.file('hop.mp4', 'one'); r.p.file('s.m4a', 'croak');
    r.frog.pics = [{ label: 'Pond: Before', src: 'a.png' }, { label: 'Pond: After', src: 'b.png' }, { label: 'Sea: After', src: 'b.png' }]; r.frog.videos = [{ label: 'Hop', src: 'hop.mp4' }]; r.frog.sounds = [{ label: 'Play', src: 's.m4a' }];
    delete r.frog.tick; await r.do('--did', 'D1', 'Two places', '--see', 'D1', 'frog', '--look', 'D1'); await r.build(); assert.deepEqual(labels(r.on.D1!), ['Pond: Before', 'Pond: After', 'Sea: After']); assert.equal(r.on.D1!.videos!.length, 1); assert.equal(r.on.D1!.sounds![0]!.label, 'Frog');
  }));
  it('a choice that was carried out needs no second yes', review(async (r) => {
    await r.build(); await r.say('Decided:\n- D1 → B: That (Which (one)?)\n'); r.items.shift(); await r.do('--did', 'D1', 'It is that now', '--see', 'D1', 'frog'); await r.build();
    assert.deepEqual(r.first, []); assert.deepEqual(r.data.settled, [{ of: 'D1', name: 'Which (one)?', said: 'That', did: 'It is that now', id: 'decided-D1', see: ['frog'] }]); assert.equal(r.data.news, 'You asked for 1 thing: 1 done.'); assert.match(r.out, /only lists it: D1/);
    await r.say('Looks good, P (1 of 2): newt\n'); assert.equal(r.file('rounds/1.json').asks[0].closed.how, 'done as asked'); await r.build(); assert.equal(r.data.settled, undefined); assert.equal(r.on['decided-D1']!.cells![2], 'It is that now');
  }));
  it('nor does a comment on words or numbers', review(async (r) => {
    await r.build(); await r.say('Please change:\n1. [frog] P: Frog\n   → say more\n'); r.frog.text = 'Hops far.'; await r.do('--did', 'frog', 'Said'); await r.build();
    assert.deepEqual(r.first, []); assert.deepEqual([r.on.frog!.tick, r.on.frog!.settled, r.on.frog!.said![0]!.did], [undefined, 1, 'Said']); assert.deepEqual(r.data.settled!.map((s) => s.id), ['frog']);
    // the next answer closes it, and from then on nobody can change it unseen. The words don't claim a yes that was never given
    await r.say('Looks good, P (1 of 1): newt\n'); assert.equal(r.file('approved.json').frog.asked, 1); await r.build(); assert.deepEqual(r.first, []); assert.match(r.on.frog!.tag!, /^As you asked, /);
    r.frog.text = 'Swims.'; await r.build(); assert.deepEqual(r.first, ['frog']); assert.deepEqual([r.on.frog!.lost!.asked, r.on.frog!.lost!.was], [1, ['Hops far.']]); assert.match(r.out, /frog: this was done as the person asked in round 1, and it has changed since \(text\)/);
  }));
  it('something against it opens it again', review(async (r) => {
    await r.build(); await r.say('Decided:\n- D1 → B: That (Which (one)?)\n\nPlease change:\n1. [frog] P: Frog\n   → say more\n'); r.items.shift(); r.frog.text = 'Hops far.'; await r.do('--did', 'frog', 'Said', '--did', 'D1', 'That'); await r.build(); assert.equal(r.first.length, 0);
    await r.say('Please change:\n1. [frog] P: Frog (still not right, asked in round 1)\n   → too long now\n2. [decided-D1] Decisions: Which (one)?\n   → not like this\n'); assert.deepEqual(r.file('rounds/1.json').asks.map((a: any) => a.closed.how), ['asked again', 'asked again']); assert.deepEqual(r.file('approved.json'), {});
    r.frog.text = 'Hops.'; await r.do('--did', 'frog', 'Short'); await r.build(); assert.ok(r.first.includes('frog'), 'the second try is looked at');
  }));
  it('what only a person can judge still comes back', review(async (r) => {
    await r.build(); await r.say('Please change:\n1. [newt] P: Newt\n   → sadder\n2. [frog] P: Frog\n   → say more\n'); r.p.file('b.png', png(GREEN)); r.frog.text = 'Hops far.'; await r.do('--did', 'newt', 'Sad', '--did', 'frog', 'Said'); await r.build(); assert.deepEqual(r.first, ['newt']);
    await r.do('--look', 'frog'); await r.build(); assert.deepEqual(r.first.toSorted(), ['frog', 'newt']); await r.do('--not-done', 'frog', 'No room'); await r.build(); assert.match(r.first.join(), /^frog,/);
    assert.equal((await r.p.run('answer.ts', '--look')).code, 1);
  }));
  it('done, and changed again before the next answer', review(async (r) => {
    await r.build(); await r.say('Please change:\n1. [frog] P: Frog\n   → say more\n'); r.frog.text = 'Hops far.'; await r.do('--did', 'frog', 'Said'); await r.build(); r.frog.text = 'Swims.'; r.write(); await r.say('Looks good, P (1 of 1): newt\n'); assert.ok(!r.file('rounds/1.json').asks[0].closed); assert.ok(!('frog' in r.file('approved.json')));
  }));
  it('a comment can be answered with several versions', review(async (r) => {
    await r.build(); await r.say('Please change:\n1. [newt] P: Newt\n   → sadder\n'); for (const [f, c] of [['n1.png', GREEN], ['n2.png', WHITE]] as const) r.p.file(f, png(c));
    const newt = r.items[2]; newt.options = { A: { text: 'Wet eyes', pic: 'n1.png' }, B: { text: 'Head down', pic: 'n2.png' } }; newt.advice = 'A'; await r.do('--did', 'newt', 'Two sadder ones'); await r.build();
    assert.deepEqual(r.first, ['newt']); assert.deepEqual(Object.keys(r.on.newt!.options!), ['A', 'B']); assert.equal(r.on.newt!.said![0]!.words[0], 'sadder');
    await r.say('Decided:\n- newt → B: Head down (Newt)\n'); delete newt.options; delete newt.advice; newt.pics = ['n2.png']; await r.do('--did', 'newt', 'His head is down'); await r.build(); assert.deepEqual(r.first, []); assert.equal(r.on.newt!.settled, 1);
  }));
  it('a comment and the question it led to are one thing', review(async (r) => {
    const icon = { id: 'D2', name: 'Which icon now?', options: { A: { text: 'Leaf', pic: 'n1.png' }, B: { text: 'Drop', pic: 'n2.png' } }, advice: 'A' }; r.p.file('n1.png', png(GREEN)); r.p.file('n2.png', png(WHITE));
    await r.build(); await r.say('Please change:\n1. [D1] P: Which (one)?\n   → too messy\n2. [newt] P: Newt\n   → At 25% from the left, 40% from the top: eyes\n'); r.items.shift(); r.items.unshift(icon);
    await r.do('--did', 'D1', 'Two new ones', '--see', 'D1', 'D2'); await r.do('--did', 'newt', 'New eyes, see the icons', '--see', 'newt', 'D2'); await r.build();
    assert.deepEqual(r.first, ['D2']); assert.ok(!r.on.D1); assert.deepEqual([r.on.newt!.tick, r.on.newt!.joined], [undefined, ['D2']]); assert.equal(r.data.settled, undefined); assert.equal(r.data.news, 'You asked for 2 things: 2 done.');
    const s = r.on.D2!.said!.at(-1)!; assert.deepEqual(s.words, ['Which (one)?: too messy']); assert.equal(s.did, 'Which (one)?: Two new ones\nNewt: New eyes, see the icons'); assert.deepEqual(s.spots, [{ n: 1, t: 'eyes' }]); assert.deepEqual(r.on.D2!.pics!.map((p) => p.pins), [[[25, 40, 1]]]); assert.deepEqual(Object.keys(r.on.D2!.options!), ['A', 'B']);
    // one answer is the answer to all of it, and a comment goes on with the same story
    await r.say('Please change:\n1. [D2] P: Which icon now? (still not right, asked in round 1)\n   → still messy\n'); assert.deepEqual(r.file('rounds/1.json').asks.map((a: any) => a.closed.how), ['asked again', 'asked again']); assert.deepEqual([r.file('rounds/2.json').asks[0].same, r.file('rounds/2.json').asks[0].since], [['D1', 'newt'], 1]);
    icon.options.A.text = 'Bare leaf'; await r.do('--did', 'D2', 'Simpler'); await r.build(); assert.deepEqual(r.first, ['D2']); assert.equal(r.on.D2!.said!.length, 3); assert.equal(r.on.D2!.said!.at(-1)!.words[0], 'still messy'); assert.match(r.out, /D2: asked for 3 times/);
    await r.say('Decided:\n- D2 → A: Bare leaf (Which icon now?)\n'); r.items.shift(); await r.do('--did', 'D2', 'It is the icon'); await r.build(); assert.ok(!r.first.includes('D2')); assert.deepEqual(r.data.settled!.map((x) => x.of), ['D2']);
  }));
  it('a choice closes what led to it', review(async (r) => {
    await r.build(); await r.say('Please change:\n1. [newt] P: Newt\n   → sadder\n'); r.items.push({ id: 'D3', name: 'How sad?', options: { A: 'A bit', B: 'Very' } }); await r.do('--did', 'newt', 'Two ways', '--see', 'newt', 'D3'); await r.build(); assert.deepEqual(r.first, ['D3']);
    await r.say('Decided:\n- D3 → B: Very (How sad?)\n'); assert.equal(r.file('rounds/1.json').asks[0].closed.how, 'answered'); assert.deepEqual(r.file('approved.json'), {});
  }));
  it('a comment and the new thing it led to are one thing', review(async (r) => {
    await r.build(); await r.say('Anything else:\n   No music\n'); r.items.push({ id: 'song', name: 'Song', text: 'Slow.', tick: true }); await r.do('--did', 'any-1', 'A song', '--see', 'any-1', 'song'); await r.build();
    assert.deepEqual(r.first, ['song']); assert.equal(r.on.song!.said![0]!.words[0], 'No music'); assert.ok(r.on.song!.tick); await r.say('Looks good, P (1 of 3): song\n'); assert.equal(r.file('rounds/1.json').asks[0].closed.how, 'accepted'); await r.build(); assert.deepEqual(r.first, []);
  }));
  it('a new picture of its own is still looked at', review(async (r) => {
    await r.build(); await r.say('Please change:\n1. [newt] P: Newt\n   → sadder\n'); r.p.file('b.png', png(GREEN)); await r.do('--did', 'newt', 'Sad, and so is the frog', '--see', 'newt', 'frog'); await r.build(); assert.deepEqual(r.first, ['newt']); assert.equal(r.on.frog!.said, undefined);
  }));
  it('what was not done is not mixed with what was', review(async (r) => {
    await r.build(); await r.say('Please change:\n1. [x] P: X\n   → one\n2. [y] P: Y\n   → two\n'); await r.do('--did', 'x', 'Yes', '--see', 'x', 'frog', '--not-done', 'y', 'No', '--see', 'y', 'frog'); await r.build(); assert.deepEqual(r.first, ['y', 'frog']); assert.equal(r.on.frog!.said!.at(-1)!.did, 'Yes');
  }));
  it('the same subject twice, and nothing links them', review(async (r) => {
    r.items[0].name = 'Which app icon do you like?'; await r.build(); await r.say('Please change:\n1. [D1] P: Which app icon do you like?\n   → too messy\n2. [newt] P: Newt\n   → sadder\n'); r.items[0] = { id: 'D2', name: 'Which app icon?', options: { A: 'This', B: 'That' } }; r.p.file('b.png', png(GREEN)); r.items.push({ id: 'n2', name: 'Pond', pics: ['b.png'], tick: true });
    await r.do('--did', 'D1', 'Two new ones', '--look', 'D1', '--did', 'newt', 'Sad'); await r.build(); assert.match(r.out, /D1 and D2 look like the same subject/); assert.match(r.out, /newt and n2 look like the same subject/); assert.ok(!/frog/.test(r.out.match(/.*same subject.*/g)!.join()));
    await r.do('--see', 'D1', 'D2'); await r.build(); assert.ok(!r.out.includes('D1 and D2'));
  }));
  it('done, and nothing changed', review(async (r) => { await r.build(); await r.say(ASK); await r.do('--did', 'newt', 'Happier'); await r.build(); assert.match(r.out, /still looks exactly as it did/); }));
  it('a spot on a picture that did not change is on that picture', review(async (r) => { r.p.file('c.png', png(WHITE)); r.items[2].pics = [{ label: 'Front', src: 'b.png' }, { label: 'Back', src: 'c.png' }]; await r.build(); await r.say('Please change:\n1. [newt] P: Newt\n   → At 10% from the left, 20% from the top of "Back": tail\n   → At 1% from the left, 2% from the top of "Gone": ear\n'); r.p.file('b.png', png(GREEN)); await r.do('--did', 'newt', 'Longer'); await r.build();
    assert.deepEqual(r.on.newt!.pics!.map((p) => [p.label, p.pins]), [['When you wrote this', undefined], ['Now', undefined], ['Back', [[10, 20, 1]]]]); assert.deepEqual(r.on.newt!.said![0]!.words, ['At 1% from the left, 2% from the top of "Gone": ear']);
    await r.say('Please change:\n1. [newt] P: Newt (still not right, asked in round 1)\n   → At 30% from the left, 40% from the top of "Now": nose\n'); r.p.file('b.png', png(RED)); await r.do('--did', 'newt', 'Shorter'); await r.build(); assert.deepEqual(r.on.newt!.pics!.map((p) => [p.label, p.pins]), [['When you wrote this', [[30, 40, 1]]], ['Now', undefined], ['Back', undefined]]); }));
  it('a new pair keeps its own names, so the old picture is never called Now', review(async (r) => { await r.build(); await r.say('Please change:\n1. [newt] P: Newt\n   → sadder\n'); r.p.file('c.png', png(WHITE)); r.p.file('e.png', png(RED));
    r.items[2].pics = [{ label: 'Before: Pond', src: 'c.png' }, { label: 'After: Pond', src: 'e.png' }]; await r.do('--did', 'newt', 'Sad'); await r.build();
    assert.deepEqual(r.on.newt!.pics!.filter((p) => p.pair === 'Pond').map((p) => p.tag), ['Before', 'After']); }));
  it('words that changed stand beside the old ones', review(async (r) => { await r.build(); await r.say('Please change:\n1. [frog] P: Frog\n   → say more\n'); r.frog.text = 'Hops far.'; await r.do('--did', 'frog', 'Said'); await r.build(); assert.deepEqual(r.on.frog!.said![0]!.was, ['Hops.']); }));
  it('what a decision was is known from the rounds', review(async (r) => {
    r.p.file('two.png', png(WHITE)); r.items[0].options.B = { text: 'That', pic: 'two.png' }; await r.build(); await r.say('Decided:\n- D1 → B: That (Which (one)?)\n'); r.items.shift(); r.frog.text = 'As in D1.'; await r.do('--did', 'D1', 'Done');
    r.write = () => r.p.write({ project: 'T', past: [{ id: 'D1', later: 'not any more' }], parts: [{ id: 'p', name: 'P', items: r.items }] }); await r.build(); assert.ok(r.on['decided-D1']!.chosen!.src); assert.equal(r.on['decided-D1']!.later, 'not any more'); assert.equal(r.data.past, undefined);
  }));
  it('the same text twice', review(async (r) => { await r.build(); await r.say(ASK); assert.match(await r.say(ASK), /already saved as round 1/); assert.ok(!r.has('rounds/2.json')); }));
  it('an old comment that was not cleared', review(async (r) => { await r.build(); await r.say(ASK); await r.say(ASK.replace('Please change:\n1.', 'Written before the last change, so maybe done already:\n-') + '\nLooks good, P (1 of 2): frog\n'); assert.deepEqual(r.file('rounds/2.json').asks, []); }));
  it('decisions stay on a list', review(async (r) => {
    await r.build(); assert.ok(!r.on['decided-D1']); await r.say('Decided:\n- D1 → B: That (Which (one)?)\n   My comment: soon\n'); r.items.shift(); await r.build();
    assert.deepEqual(r.on['decided-D1']!.cells!.slice(0, 3), ['Which (one)?', 'That; soon', 'Nothing yet']); const p = r.data.parts.at(-1)!; assert.deepEqual([p.name, p.group], ['Decisions', 'Behind it']);
    await r.do('--did', 'D1', 'It is that now'); await r.build(); await r.say('Looks good, Look here first (1 of 1): D1\n'); await r.build(); assert.deepEqual(r.first, []); assert.equal(r.on['decided-D1']!.cells![2], 'It is that now'); assert.equal(r.file('rounds/1.json').asks[0].closed.how, 'accepted');
    await r.say('Please change:\n1. [decided-D1] Decisions: Which (one)?\n   → I want this after all\n'); await r.do('--did', 'decided-D1', 'Back to this'); await r.build(); assert.deepEqual(r.first, []); assert.deepEqual(r.data.settled!.map((s) => s.of), ['decided-D1']);
  }));
  it('about something that is gone', review(async (r) => { await r.build(); await r.say('About things that are no longer on the page:\n- [x] → bring it back\n'); await r.build(); assert.deepEqual(r.first, ['x']); assert.deepEqual(r.on.x!.said![0]!.words, ['bring it back']); }));
  it('there is no command that closes', review(async (r) => { await r.build(); await r.say(ASK); const { code, out } = await r.p.run('answer.ts', '--did', 'frog', 'x'); assert.equal(code, 1); assert.match(out, /frog is not open/); assert.ok(!('closed' in r.file('rounds/1.json').asks[0])); }));
  it('lines that fit nowhere are named', review(async (r) => { await r.build(); assert.ok((await r.say('hello there\n\nLooks good, P (1 of 2): frog\n')).includes('read it yourself: "hello there"')); }));
  it('text that is no answer', review(async (r) => { await r.build(); assert.equal((await r.p.pipe('hello')).code, 1); assert.ok(!r.has('rounds')); }));
  it('a broken round is not thrown away', review(async (r) => { await r.build(); mkdirSync(join(r.p.d, 'rounds')); r.p.file('rounds/1.json', '{'); const { code, out } = await r.p.run('build.ts'); assert.equal(code, 1); assert.match(out, /repair it/); }));
  it('--check says when the page is old', review(async (r) => {
    const check = async () => (await r.p.run('build.ts', '--check')).out, page = join(r.p.d, 'human-review.html'); await r.build(); assert.match(await check(), /as new as its content/);
    const t = statSync(page).mtimeMs / 1000 + 5; r.p.file('a.png', png(GREEN)); utimesSync(join(r.p.d, 'a.png'), t, t); assert.match(await check(), /out of date\. Newer than it: a\.png/); rmSync(page); assert.match(await check(), /no page yet/);
  }));
  it('--check writes nothing', review(async (r) => { await r.build(); rmSync(join(r.p.d, 'shown.json')); await r.p.run('build.ts', '--check'); assert.ok(!r.has('shown.json')); }));
});
