// The content file: what is right, what is wrong, and what is said about it. node --test tests/build.test.ts
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { project } from './project.ts';

const Q = { id: 'D1', name: 'Which one?', options: { A: 'This', B: 'That' }, advice: 'A' }, A = { id: 'a', name: 'A' };
const content = (items: object[], part: object = {}) => ({ project: 'T', parts: [{ id: 'p', name: 'P', items, ...part }] });

describe('build', { concurrency: 4 }, () => {
  const wrong = (name: string, words: string, items: object[], part?: object) => it(name, project(async (p) => {
    p.write(content(items, part)); const { code, out } = await p.run('build.ts'); assert.equal(code, 1, out); assert.ok(out.includes(words), out); assert.ok(!existsSync(join(p.d, 'human-review.html')));
  }));
  it('builds', project(async (p) => { p.write(content([Q])); const { code, out } = await p.run('build.ts'); assert.equal(code, 0, out); assert.ok(existsSync(join(p.d, 'human-review.html'))); }));
  it('--check writes nothing', project(async (p) => { p.write(content([Q])); assert.equal((await p.run('build.ts', '--check')).code, 0); assert.deepEqual(readdirSync(p.d), ['content.json']); }));
  it('a picture of an answer that does not say so is named', project(async (p) => {
    const q = (...pics: string[]) => ({ ...Q, options: { A: 'Goblins', B: 'Hamsters' }, pics: pics.map((label) => ({ label, src: null })) }), said = async (i: object) => { p.write(content([i])); return (await p.run('build.ts')).out; };
    assert.match(await said(q('Goblins at work', 'Hamsters at work')), /"Goblins at work" shows A, "Hamsters at work" shows B, and stands apart/);
    for (const i of [q('A: at work', 'B: at work', 'The room'), q('Goblins at work', 'The room'), q('Goblins and hamsters')]) assert.doesNotMatch(await said(i), /stands apart/);
  }));
  wrong('the same id twice', 'used twice', [Q, Q]);
  wrong('a missing file', 'no file gone.png', [{ ...A, pics: ['gone.png'] }]);
  wrong('an unknown field', '"optoins"', [{ ...A, optoins: {} }]);
  wrong('advice that is no option', 'not one of the options', [{ ...Q, advice: 'C' }]);
  wrong('the same label twice', 'own label', [{ ...A, pics: [null, null] }]);
  wrong('too few cells', '1 cells for 2 columns', [{ id: 'a', cells: ['x'] }], { cols: ['A', 'B'] });
  wrong('a link that runs a script', 'not a web address', [{ ...A, links: [{ label: 'x', href: 'javascript:alert(1)' }] }]);
  wrong('"next" without a flow', 'needs "flow"', [{ ...A, next: ['a'] }]);
  wrong('a flow to nowhere', 'not a step', [{ ...A, next: ['b'] }], { flow: true });
  wrong('from nowhere', 'not on the page', [{ ...A, from: ['b'] }]);
  wrong('from itself', 'comes from itself', [{ ...A, from: ['b'] }, { id: 'b', name: 'B', from: 'a' }]);
  wrong('trees without their layout', 'need "layout": "tree"', [A], { trees: ['a'] });
  wrong('a tree of nothing', 'no b to show a tree of', [A], { layout: 'tree', trees: ['b'] });
  wrong('an unknown layout', 'layout is grid or tree', [A], { layout: 'trees' });

  it('gives advice about a flow', project(async (p) => {
    p.write(content([{ ...A, kind: 'start', next: ['b'] }, { id: 'b', name: 'B' }, { id: 'c', name: 'C', kind: 'end' }], { flow: true })); const { code, out } = await p.run('build.ts');
    assert.equal(code, 0, out); assert.match(out, /b: a dead end/); assert.match(out, /c: no way leads here/);
  }));
  it('a flow can lead to another section', project(async (p) => {
    p.write({ project: 'T', parts: [{ id: 'p', name: 'P', sections: [{ id: 'a', name: 'One', flow: true, items: [{ id: 'a1', name: 'A', next: [{ to: 'b2', label: 'a label that is far too long' }] }] },
      { id: 'b', name: 'Two', flow: true, items: [{ id: 'b1', name: 'B', kind: 'end' }, { id: 'b2', name: 'C', kind: 'end' }] }] }] });
    const { code, out } = await p.run('build.ts'); assert.equal(code, 0, out); assert.doesNotMatch(out, /b2: no way/);
  }));
  it('a question number is not used again', project(async (p) => {
    p.write(content([Q])); await p.run('build.ts'); p.write(content([{ ...Q, name: 'Something else?' }])); const { code, out } = await p.run('build.ts'); assert.equal(code, 0); assert.match(out, /give it a new number/);
  }));
  it('content cannot break out of its place', project(async (p) => {
    p.write(content([{ id: 'a', name: '</script><b>', md: '<img src=x onerror=alert(1)> `a|b` %%JS%%' }])); assert.equal((await p.run('build.ts')).code, 0); const page = readFileSync(join(p.d, 'human-review.html'), 'utf8');
    assert.equal(page.split('</script>').length, 4); assert.ok(!page.includes('<img src=x')); assert.ok(page.includes('%%JS%%'));
  }));
  it('a document becomes chapters', project(async (p) => {
    writeFileSync(join(p.d, 'a.md'), '# T\n\nHello\n\n## One\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n```\n## not a chapter\n```\n\n## Two\n\n- x\n  more\n- y\n');
    p.write(content([], { file: 'a.md' })); const { code, out } = await p.run('build.ts'); assert.equal(code, 0, out); assert.match(out, /1 parts, 3 things/);
  }));
  it('a changed thing gets a new fingerprint', project(async (p) => {
    const print = async (i: object) => { p.write(content([i])); await p.run('build.ts'); return readFileSync(join(p.d, 'human-review.html'), 'utf8').match(/"print":"(.{8})/)![1]; };
    const a = await print(Q); assert.equal(await print({ ...Q, advice: 'B' }), a); assert.notEqual(await print({ ...Q, options: { A: 'This', B: 'Other' } }), a);
  }));
});
