// The skill as other agents see it: the limits of agentskills.io/specification, and links that lead somewhere. node tests/skill.test.ts
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { ok } from './lib.ts';

const root = join(import.meta.dirname, '..'), dir = join(root, 'skills/human-review-loop'), text = readFileSync(join(dir, 'SKILL.md'), 'utf8');
const head = text.match(/^---\n([\s\S]*?)\n---\n/)?.[1] ?? '', field = (k: string) => (head.match(new RegExp(`^${k}: (.*)$`, 'm'))?.[1] ?? '').replace(/^'(.*)'$/, '$1').replaceAll("''", "'");
const name = field('name'), about = field('description'), needs = field('compatibility'), keys = [...head.matchAll(/^([\w-]+):/gm)].map((m) => m[1]!);

ok('the name is allowed, and is the name of the folder', /^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) && name.length <= 64 && name === basename(dir), name);
ok('the description has at most 1024 characters', about.length > 0 && about.length <= 1024, about.length); ok('what it needs has at most 500', needs.length > 0 && needs.length <= 500, needs.length);
ok('no field that the format does not know', keys.every((k) => ['name', 'description', 'license', 'compatibility', 'metadata', 'allowed-tools'].includes(k)), keys);
ok('SKILL.md stays under 500 lines', text.split('\n').length < 500, text.split('\n').length);

const codex = readFileSync(join(dir, 'agents/openai.yaml'), 'utf8'), short = codex.match(/short_description: "(.*)"/)?.[1] ?? '';
ok('Codex: a short description of 25 to 64 characters, and a prompt that names the skill', short.length >= 25 && short.length <= 64 && codex.includes('$' + name), short.length);

for (const f of ['README.md', 'AGENTS.md', 'skills/human-review-loop/SKILL.md', ...readdirSync(join(dir, 'references')).map((r) => 'skills/human-review-loop/references/' + r)]) {
  const t = readFileSync(join(root, f), 'utf8').replace(/```[\s\S]*?```/g, ''), links = [...t.matchAll(/\]\(([^)\s]+)\)|(?:src|href|srcset)="([^"]+)"/g)].map((m) => (m[1] ?? m[2])!.split('#')[0]!).filter((l) => l && !/^\w+:/.test(l));
  const gone = links.filter((l) => !existsSync(join(root, dirname(f), l))); ok(`${f}: every link leads to a file`, !gone.length, gone);
}
