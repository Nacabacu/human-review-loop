// The skill as other agents see it: the limits of agentskills.io/specification, what a plugin for Claude Code needs, and links that lead somewhere. node tests/skill.test.ts
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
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

// as a plugin: code.claude.com/docs/en/plugins/create-marketplace and claude.com/docs/plugins/pre-submission-checklist
const plugin = JSON.parse(readFileSync(join(dir, '.claude-plugin/plugin.json'), 'utf8')) as Record<string, string>, readme = readFileSync(join(dir, 'README.md'), 'utf8').replace(/```[\s\S]*?```/g, '');
ok('plugin: the name of the skill, a version, a description and a license', plugin.name === name && /^\d+\.\d+\.\d+$/.test(plugin.version ?? '') && !!plugin.description && plugin.license === field('license') && existsSync(join(dir, 'LICENSE')), plugin);
const shop = JSON.parse(readFileSync(join(root, '.claude-plugin/marketplace.json'), 'utf8')) as { name: string; plugins: { name: string; source: string }[] }, sold = shop.plugins.find((p) => p.name === name);
ok('plugin: the marketplace leads to the folder of the skill', !!sold && join(root, sold.source) === dir, shop.plugins); ok('plugin: the README installs it by the name of the marketplace', readFileSync(join(root, 'README.md'), 'utf8').includes(`claude plugin install ${name}@${shop.name}`), shop.name);
ok('plugin: a README of at least 40 words', readme.split(/\s+/).length >= 40);
const files = (readdirSync(dir, { recursive: true }) as string[]).filter((f) => basename(f) !== '.DS_Store' && statSync(join(dir, f)).isFile());
ok('plugin: nothing that makes Claude Code install packages', !files.some((f) => /^(package(-lock)?\.json|npm-shrinkwrap\.json|bun\.lockb?)$/.test(f)), files.filter((f) => !f.includes('/')));
const large = files.filter((f) => !/\.(png|jpe?g|gif|webp|woff2?)$/.test(f) && statSync(join(dir, f)).size >= 256 * 1024); ok('plugin: every file is under 256 KiB', !large.length, large);

for (const f of ['README.md', 'AGENTS.md', 'skills/human-review-loop/SKILL.md', 'skills/human-review-loop/README.md', ...readdirSync(join(dir, 'references')).map((r) => 'skills/human-review-loop/references/' + r)]) {
  const t = readFileSync(join(root, f), 'utf8').replace(/```[\s\S]*?```/g, ''), links = [...t.matchAll(/\]\(([^)\s]+)\)|(?:src|href|srcset)="([^"]+)"/g)].map((m) => (m[1] ?? m[2])!.split('#')[0]!).filter((l) => l && !/^\w+:/.test(l));
  const gone = links.filter((l) => !existsSync(join(root, dirname(f), l))); ok(`${f}: every link leads to a file`, !gone.length, gone);
}
