// What a project has and its page does not show: named by missing.ts and by the builder, until it is on the page or left out with a reason. node tests/missing.test.ts
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ok, run, script, test } from './lib.ts';
import { png } from './project.ts';

const FACT = 'Rain fills the pond, and the frogs can hop much further than before.\n';
await test(async (d) => {
  const put = (f: string, x: string | Buffer) => { mkdirSync(dirname(join(d, f)), { recursive: true }); writeFileSync(join(d, f), x); }, page = 'review/content.json', at = join(d, page);
  put('index.html', '<h1>Pond</h1>'); put('art/frog.png', png([1, 2, 3])); put('art/newt.png', png([4, 5, 6])); put('art/old/toad.png', png([7, 8, 9])); put('sounds/hop.wav', 'RIFF'); put('docs/shot.png', png([3, 3, 3]));
  put('docs/rain.md', '# Rain\n\n' + FACT.repeat(3)); put('docs/mud.md', '# Mud\n\n' + 'Mud slows everybody down, but the newts do not mind it at all.\n'.repeat(3));
  const write = (parts: object[], more: object = {}) => put(page, JSON.stringify({ project: 'Pond', parts, ...more })), look = () => run('missing.ts', at), build = (...a: string[]) => spawnSync('node', [script('build.ts'), at, ...a], { encoding: 'utf8' });

  const first = [{ id: 'art', name: 'Pictures', items: [{ id: 'A1', name: 'Frog', pics: ['../art/frog.png'] }] }]; write(first); let out = look();
  ok('pictures by folder, with how many', /pictures: 2 are not there/.test(out) && /art: 1 of 2/.test(out) && /art\/old: 1 of 1/.test(out), out);
  ok('sounds and documents by name', /sound: every sound/.test(out) && /sounds: 1 of 1/.test(out) && out.includes('docs/rain.md  "Rain"') && out.includes('docs/mud.md'), out);
  ok('subjects that nobody covered', ['guide', 'flow', 'screens', 'look', 'icons', 'words', 'plans', 'decisions'].every((k) => new RegExp(`^  ${k}: `, 'm').test(out)), out);
  ok('pictures in documents are not asked for, and films only when there are any', !/docs: /.test(out) && !/films|numbers/.test(out), out);
  const b = build(); ok('the builder says it in one line, and builds', b.status === 0 && /look at: a person can't find everything about the project here: no guide, no flow, .*2 pictures, .*no sound, .*no documents\. More: node/.test(b.stdout), b.stdout + b.stderr);

  const full = [{ id: 'g', name: 'Guide', items: [{ id: 'G1', name: 'What it is', text: 'A pond.' }] }, { id: 'way', name: 'From egg to frog', flow: true, items: [{ id: 'F1', name: 'Egg', kind: 'start', next: ['F2'], pics: ['../art/frog.png'] }, { id: 'F2', name: 'Frog', kind: 'end', pics: ['../art/frog.png'] }] },
    { id: 'ponds', name: 'Ponds', holds: ['screens', 'words'], items: [{ id: 'P1', name: 'The pond' }] }, { id: 'style', name: 'Paint', items: [{ id: 'K1', name: 'Paint', colors: [['Water', '#2b7fa3']] }] },
    { id: 'art', name: 'Pictures', items: [{ id: 'A1', name: 'Frog', pics: ['../art/frog.png'] }, { id: 'A2', name: 'Newt', pics: ['small/newt.webp'] }] }, { id: 'hear', name: 'To hear', items: [{ id: 'S1', name: 'Hop', sounds: ['../sounds/hop.wav'] }] },
    { id: 'plans', name: 'Plans', items: [{ id: 'N1', name: 'Next: rain' }] }, { id: 'decisions', name: 'Decisions', items: [{ id: 'X1', name: 'No fish' }] }, { id: 'docs', name: 'Documents', sections: [{ id: 'mud', name: 'Mud', file: '../docs/mud.md' }, { id: 'rain', name: 'Rain', items: [{ id: 'R1', name: 'Rain', md: FACT }] }] }];
  put('review/small/newt.webp', png([4, 5, 6])); write(full, { leftOut: [{ what: 'The old toad', why: 'Drawn again in May', files: 'art/old/' }, { what: 'Icons', why: 'There are none', part: 'icons' }] }); out = look();
  ok('all is there: by its path, by the name of a smaller copy, by its sentences, by "holds", or left out with a reason', /Nothing is missing without a reason/.test(out), out);
  const b2 = build(); ok('then the builder is silent about it', b2.status === 0 && !/can't find everything/.test(b2.stdout), b2.stdout + b2.stderr); ok('the page has the reasons', readFileSync(join(d, 'review/human-review.html'), 'utf8').includes('"leftOut":[["The old toad","Drawn again in May"],["Icons","There are none"]]'));
  put('docs/fish.md', '# Fish\n\n' + 'Fish were asked for by three people who played it last week.\n'.repeat(4)); ok('a new document is noticed at the next build', /docs\/fish\.md/.test(look()) && /here: 1 document\./.test(build('--check').stdout), look());

  write(first, { leftOut: [{ what: 'The rest', why: 'Only the pictures were asked for', all: true }] }); ok('one thing only: nothing else is looked for', /Nothing is missing/.test(look()));
  write(first, { leftOut: [{ what: 'The rest' }] }); ok('a reason is needed', /WRONG: leftOut The rest: say "what" is left out, and "why"/.test(build().stdout));
  write([{ ...first[0], holds: 'icon' }]); ok('a wrong subject is refused', /WRONG: part art: icon is not one of guide, flow/.test(build().stdout));

  // the first page that setup writes has every file in it
  for (let n = 0; n < 70; n++) put(`many/p${n}.png`, png([n, n, n])); for (let n = 0; n < 9; n++) put(`more${n}/x${n}.png`, png([n, 9, n])); put('ui/icons/star.png', png([1, 1, 1])); for (let n = 0; n < 14; n++) put(`docs/n${n}.md`, `# Note ${n}\n\n` + `Note ${n} says that pond number ${n} is deeper than all the others.\n`.repeat(4)); put('docs/decisions.md', '# Decisions\n\n' + FACT.repeat(3)); put('theme.css', ':root{--water:#2b7fa3}');
  const { rmSync } = await import('node:fs'); rmSync(join(d, 'review'), { recursive: true }); run('setup.ts', d, '--write'); out = look();
  ok('setup leaves out no picture, sound or document', !/^ {4}/m.test(out) && /On the page: .*look.*pictures.*icons.*sound.*decisions.*documents/.test(out), out);
});
