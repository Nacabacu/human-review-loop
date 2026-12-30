// What setup finds in a project, what it writes, and that the first page can be built from it. node --test tests/setup.test.ts
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { it } from 'node:test';
import { run, SCRIPTS } from './lib.ts';
import { png } from './project.ts';

const LONG = 'word '.repeat(30);
const inside = (files: Record<string, string | Buffer>, work: (d: string) => void) => () => {
  const d = mkdtempSync(join(tmpdir(), 'hr-')); try { for (const [f, body] of Object.entries(files)) { mkdirSync(dirname(join(d, f)), { recursive: true }); writeFileSync(join(d, f), body); } work(d); } finally { rmSync(d, { recursive: true, force: true }); }
};
const read = (d: string, f: string) => JSON.parse(readFileSync(join(d, 'review', f), 'utf8'));
const refresh = (d: string) => spawnSync('node', [join(d, 'review/refresh.mjs')], { encoding: 'utf8', env: { ...process.env, HUMAN_REVIEW_SKILL: join(SCRIPTS, '..') } });

it('a website: pages, how to run it, documents, pictures', inside({
  'package.json': '{\n  "name": "shop",\n  "scripts": {\n    "dev": "next dev -p 4100"\n  },\n  "dependencies": { "next": "16", "react": "19" }\n}\n', 'app/page.tsx': '', 'app/(shop)/cart/page.tsx': '', 'app/item/[id]/page.tsx': '', 'app/api/x/route.ts': '', 'app/@modal/page.tsx': '',
  'docs/plan.md': '# The plan\n' + LONG, 'LICENSE.md': LONG, 'public/art/cup.png': png([1, 2, 3]), 'node_modules/x/docs/a.md': '# No\n' + LONG, 'messages/en.json': '{}', 'CLAUDE.md': 'x' }, (d) => {
  const out = run('setup.ts', d); assert.match(out, /Next\.js/); assert.match(out, /npm run dev/); assert.match(out, /localhost:4100/); assert.match(out, /\/cart {2}Cart/); assert.match(out, /Which real one to show for \/item\/\[id\]/); assert.doesNotMatch(out, /modal|LICENSE|node_modules/); assert.match(out, /messages\/en\.json/); assert.ok(!existsSync(join(d, 'review')), 'only looking writes nothing');
  run('setup.ts', d, '--write'); assert.deepEqual(read(d, 'shots.json').pages.map((p: any) => p.url), ['http://localhost:4100/cart', 'http://localhost:4100/']); const parts = read(d, 'content.json').parts; assert.deepEqual(parts.map((p: any) => p.id), ['decide', 'screens', 'assets', 'plans']);
  assert.equal(readFileSync(join(d, 'package.json'), 'utf8'), '{\n  "name": "shop",\n  "scripts": {\n    "review": "node review/refresh.mjs",\n    "dev": "next dev -p 4100"\n  },\n  "dependencies": { "next": "16", "react": "19" }\n}\n');
  writeFileSync(join(d, 'review/content.json'), '{"project": "mine", "parts": []}'); assert.match(run('setup.ts', d, '--write'), /kept {4}review\/content\.json/); assert.equal(read(d, 'content.json').project, 'mine');
}));
it('plain pages: the first review page is one command away', inside({ 'index.html': '<h1>Hi</h1>', 'about.html': '<h1>Us</h1>', 'art/a.png': png([9, 9, 9]), 'sounds/hop.wav': 'RIFF', 'README.md': '# Hop\n' + LONG }, (d) => {
  run('setup.ts', d, '--write'); const r = refresh(d); assert.equal(r.status, 0, r.stdout + r.stderr); assert.ok(existsSync(join(d, 'review/human-review.html'))); assert.match(r.stdout, /4 pictures/); assert.match(r.stdout, /4 parts/);
}));
it('only an idea', inside({ 'notes.txt': 'a game about soup' }, (d) => {
  assert.match(run('setup.ts', d), /a new project[^]*What is it, and who is it for/); run('setup.ts', d, '--write'); assert.ok(existsSync(join(d, 'review/idea.md'))); writeFileSync(join(d, 'review/idea.md'), '# Soup\n\n## What it is\n\nA game about soup.\n'); writeFileSync(join(d, 'review/plan.md'), '# Plan\n\n## First\n\nThe pot.\n');
  const r = refresh(d); assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /Decide: empty, so it is left out/); assert.match(r.stdout, /2 parts, 2 things/);
}));
it('a phone app', inside({ 'App.xcodeproj/project.pbxproj': 'PRODUCT_BUNDLE_IDENTIFIER = com.ex.soup;\nPRODUCT_BUNDLE_IDENTIFIER = com.ex.soupTests;', 'App/Info.plist': '<key>CFBundleURLSchemes</key><array><string>soup</string></array>', 'App/PotScreen.swift': '', 'App/CartView.swift': '', 'App/CartRowView.swift': '' }, (d) => {
  const out = run('setup.ts', d, '--write'); assert.match(out, /iOS app: com\.ex\.soup\n/); assert.match(out, /soup:\/\//); const c = read(d, 'phone.json'); assert.equal(c.app, 'com.ex.soup'); assert.equal(c.platform, 'ios'); assert.deepEqual(c.screens.map((s: any) => s.id), ['cart-view', 'pot-screen']); assert.equal(read(d, 'content.json').parts[1].items[0].pics[0], 'shots/ios/cart-view.png');
}));
