#!/usr/bin/env node
// Looks at a project and says what a review page for it can show, and what only the person can tell.
//   node setup.ts [folder]                 only looks: how to run it, screens, documents, pictures, sounds, words, colors
//   node setup.ts [folder] --write         also writes review/content.json, what to photograph, and review/refresh.mjs (one command that makes the page again)
//   node setup.ts [folder] --write --new   for a project that is only an idea: review/idea.md and review/plan.md to fill in
// It never changes a file that is there already, except for one line in the "scripts" of package.json: "review": "node review/refresh.mjs".
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { sha, start, Stop } from './common.ts';
import { flowsIn } from './mermaid.ts';

const SKIP = new Set('node_modules dist build out target vendor Pods DerivedData Carthage coverage venv env bin obj Library Temp Logs review test-results playwright-report __pycache__ fixtures __tests__ __mocks__'.split(' '));
const PICTURES = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif', '.gif', '.svg']), SOUNDS = new Set(['.mp3', '.wav', '.ogg', '.m4a', '.aac', '.flac']), FILMS = new Set(['.mp4', '.mov', '.webm', '.m4v']);
type Screen = { id: string; name: string; url?: string; needs?: string[] };
type Found = {
  root: string; name: string; files: string[]; kinds: string[]; run: string[]; port: number | null; screens: Screen[]; from: string; docs: { file: string; title: string; words: number }[];
  pictures: Map<string, string[]>; sounds: Map<string, string[]>; films: string[]; words: string[]; colors: string[]; app: { ios?: string | undefined; android?: string | undefined; schemes: string[] }; agents: string[]; ready: boolean;
};

function walk(root: string): string[] {
  const out: string[] = [], go = (d: string, deep: number) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (out.length > 30000 || e.name.startsWith('.') || (e.isDirectory() && (SKIP.has(e.name) || /\.(xcodeproj|xcworkspace|app|framework|bundle)$/.test(e.name)))) { if (/\.xcodeproj$/.test(e.name)) out.push(relative(root, join(d, e.name, 'project.pbxproj'))); continue; }
      if (e.isDirectory()) { if (deep < 9) go(join(d, e.name), deep + 1); } else if (e.isFile()) out.push(relative(root, join(d, e.name)));
    }
  }; go(root, 0); return out.map((f) => f.split(sep).join('/')).sort();
}
const word = (t: string) => t.replace(/[-_]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim().replace(/^./, (c) => c.toUpperCase());
const slug = (t: string) => t.normalize('NFKD').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase();

/** "app/(shop)/cart/page.tsx" is the page /cart. A part such as [id] needs a real value. */
function routes(files: string[], kinds: string[]): { screens: Screen[]; from: string } {
  const rules: [string, RegExp][] = [['SvelteKit', /^(?:.*\/)?src\/routes\/((?:.*\/)?)\+page\.(?:svelte|md)$/], ['Next.js', /^(?:.*\/)?(?:src\/)?app\/((?:.*\/)?)page\.(?:tsx|jsx|ts|js|mdx)$/], ['Next.js', /^(?:src\/)?pages\/(?!api\/|_)(.*)\.(?:tsx|jsx)$/], ['Astro', /^(?:.*\/)?src\/pages\/(.*)\.(?:astro|md|mdx)$/], ['Nuxt', /^(?:app\/)?pages\/(.*)\.vue$/], ['Expo', /^(?:src\/)?app\/(?!.*(?:_layout|\+))(.*)\.(?:tsx|jsx)$/], ['HTML', /^(?!(?:.*\/)?(?:docs?|tests?|coverage|public|static)\/)(.*)\.html$/]];
  for (const [kind, rule] of rules) {
    if (kind !== 'HTML' && !kinds.includes(kind)) continue; const seen = new Map<string, Screen>();
    for (const f of files) {
      const m = f.match(rule); if (!m) continue; const bits = m[1]!.split('/').filter((x) => x && x !== 'index' && !/^\(.*\)$/.test(x)); if (kind !== 'HTML' && bits.some((x) => /^[@_]/.test(x))) continue;
      const url = kind === 'HTML' ? f : '/' + bits.join('/'), needs = bits.filter((x) => /^[[:]/.test(x)); seen.set(url, { id: slug(bits.join('-')) || 'home', name: word((kind === 'HTML' ? bits.slice(-1) : bits.filter((x) => !needs.includes(x))).join(', ') || 'Home') + (needs.length ? ' (one)' : ''), url, ...(needs.length ? { needs } : {}) });
    }
    if (seen.size) return { screens: [...seen.values()], from: kind };
  }
  const native = files.filter((f) => /(Screen|Page|View|Activity|Fragment)\.(swift|kt|dart)$/.test(f) && !/preview|cell|row|test/i.test(f)); return { screens: native.map((f) => { const n = basename(f).replace(/\.\w+$/, ''); return { id: slug(word(n)), name: word(n.replace(/(Screen|Page|View|Activity|Fragment)$/, '')) || n }; }), from: 'names of files' };
}

export function look(folder: string): Found {
  const root = resolve(folder); if (!existsSync(root) || !statSync(root).isDirectory()) throw new Stop(`There is no folder ${folder}`);
  const files = walk(root), text = (f: string) => { try { return readFileSync(join(root, f), 'utf8'); } catch { return ''; } }, has = (rule: RegExp) => files.find((f) => rule.test(f));
  const kinds: string[] = [], run: string[] = []; let pack: any = {}; try { pack = JSON.parse(text('package.json') || '{}'); } catch { /* not ours to repair */ } const deps = { ...pack.dependencies, ...pack.devDependencies };
  for (const [name, dep] of [['Next.js', 'next'], ['SvelteKit', '@sveltejs/kit'], ['Astro', 'astro'], ['Nuxt', 'nuxt'], ['Expo', 'expo'], ['React Native', 'react-native'], ['Electron', 'electron'], ['Phaser', 'phaser'], ['three.js', 'three'], ['Vite', 'vite'], ['React', 'react'], ['Vue', 'vue'], ['Svelte', 'svelte']] as const) if (deps[dep]) kinds.push(name);
  const manager = existsSync(join(root, 'pnpm-lock.yaml')) ? 'pnpm' : existsSync(join(root, 'yarn.lock')) ? 'yarn' : ['bun.lock', 'bun.lockb'].some((f) => existsSync(join(root, f))) ? 'bun' : 'npm';
  for (const s of ['dev', 'start', 'serve', 'ios', 'android']) if (pack.scripts?.[s]) run.push(`${manager} run ${s}   (${pack.scripts[s]})`);
  const xcode = has(/\.xcodeproj\/project\.pbxproj$/), gradle = has(/(^|\/)app\/build\.gradle(\.kts)?$/), flutter = has(/(^|\/)pubspec\.yaml$/); if (flutter) { kinds.push('Flutter'); run.push('flutter run'); } if (xcode) kinds.push('Xcode'); if (gradle) kinds.push('Android');
  if (has(/(^|\/)project\.godot$/)) kinds.push('Godot'); if (has(/(^|\/)ProjectSettings\/ProjectVersion\.txt$/)) kinds.push('Unity'); if (/bevy/.test(text('Cargo.toml'))) kinds.push('Bevy');
  const port = Number(Object.values(pack.scripts || {}).join(' ').match(/(?:--port|-p)[= ](\d{4,5})/)?.[1]) || ({ 'Next.js': 3000, Nuxt: 3000, Astro: 4321, SvelteKit: 5173, Vite: 5173 } as Record<string, number>)[kinds.find((k) => ['Next.js', 'Nuxt', 'Astro', 'SvelteKit', 'Vite'].includes(k)) || ''] || null;
  const schemes = [...new Set([...files.filter((f) => /Info\.plist$/.test(f)).flatMap((f) => [...(text(f).match(/CFBundleURLSchemes<\/key>\s*<array>(.*?)<\/array>/s)?.[1] || '').matchAll(/<string>([^<$]+)<\/string>/g)].map((m) => m[1]!)), ...files.filter((f) => /AndroidManifest\.xml$/.test(f)).flatMap((f) => [...text(f).matchAll(/android:scheme="([^"]+)"/g)].map((m) => m[1]!)), ...[text('app.json').match(/"scheme"\s*:\s*"([^"]+)"/)?.[1] || []].flat()])].filter((s) => !/^https?$/.test(s));
  const app = { ios: xcode && [...text(xcode).matchAll(/PRODUCT_BUNDLE_IDENTIFIER = "?([\w.-]+)"?;/g)].map((m) => m[1]!).filter((x) => !/tests?$|widget|extension/i.test(x)).sort((a, b) => a.length - b.length)[0], android: gradle && text(gradle).match(/applicationId\s*=?\s*["']([\w.]+)["']/)?.[1], schemes };
  const docs = files.filter((f) => /\.(md|mdx)$/i.test(f) && f.split('/').length < 5 && !/(^|\/)(license|changelog|contributing|code_of_conduct|security|agents|claude|gemini|copilot-instructions)\.md$/i.test(f) && !/(^|\/)(src|content|posts|blog|pages)\//.test(f)).map((file) => { const t = text(file); return { file, title: t.match(/^#\s+(.+)$/m)?.[1]!.replace(/[`*]/g, '').trim() || word(basename(file).replace(/\.\w+$/, '')), words: t.split(/\s+/).length }; }).filter((d) => d.words > 20);
  const group = (kinds: Set<string>, skip = /(^|\/)(docs|\.github)\//) => { const m = new Map<string, string[]>(); for (const f of files) if (kinds.has(extname(f).toLowerCase()) && !skip.test(f)) m.set(dirname(f), [...(m.get(dirname(f)) || []), f]); return m; };
  return { root, name: word(pack.name && !/[@/]/.test(pack.name) ? pack.name : basename(root)), files, kinds, run, port, ...routes(files, kinds), docs, pictures: group(PICTURES), sounds: group(SOUNDS), films: files.filter((f) => FILMS.has(extname(f).toLowerCase())),
    words: files.filter((f) => /\.(xcstrings|arb|po)$|(^|\/)(locales?|messages|i18n|lang|translations)\/.*\.(json|ya?ml)$|values(-\w+)?\/strings\.xml$|\.lproj\/.*\.strings$/.test(f)).slice(0, 40), colors: files.filter((f) => /tailwind\.config\.\w+$|(theme|tokens|colors?|palette)\.(css|scss|ts|js|json|swift|kt|dart)$|(globals?|app|index|main|style)\.css$/i.test(f)).slice(0, 20),
    app, agents: ['AGENTS.md', 'CLAUDE.md', 'GEMINI.md', '.github/copilot-instructions.md'].filter((f) => existsSync(join(root, f))), ready: existsSync(join(root, 'review/content.json')) };
}

/** Folders whose files are the product's own: not pictures in documents or tests, and not the same icon in ten sizes. */
export const inUse = (m: Map<string, string[]>): [string, string[]][] => [...m].filter(([d]) => !/(^|\/)(docs?|research|tests?|mipmap[\w-]*|drawable[\w-]*|[\w-]+\.(appiconset|imageset|launchimage))(\/|$)/i.test(d));

/** An app that runs on a phone and not at a web address. */
const isApp = (f: Found) => !!(f.app.ios || f.app.android || f.kinds.some((k) => ['Expo', 'React Native', 'Flutter', 'Xcode', 'Android'].includes(k)));
export const isNew = (f: Found) => f.files.filter((x) => /\.(tsx?|jsx?|svelte|vue|astro|swift|kt|dart|py|rs|go|html|gd|cs|java|rb|php)$/.test(x)).length < 3 && !f.screens.length && !isApp(f);
function unknown(f: Found): string[] {
  const q: string[] = []; if (isNew(f)) return ['What is it, and who is it for?', 'What must work first?', 'Is there anything it should look like, or never look like?'];
  if (f.kinds.includes('Expo') && f.kinds.includes('React')) q.push('Is the phone app the one to look at, or the website?'); if (!f.run.length && !f.screens.length) q.push('How is it started?'); const need = f.screens.filter((s) => s.needs); if (need.length) q.push(`Which real one to show for ${need.slice(0, 4).map((s) => s.url).join(', ')}? (try the project's test data first)`);
  if (f.screens.some((s) => /login|sign-?in|account|admin|dashboard|settings/i.test(s.id))) q.push('Some screens may need a login: is there a test account? (never a real password in the chat)'); return q;
}
function report(f: Found): string {
  const L = [`${f.name}: ${isNew(f) ? 'a new project, with hardly any code yet' : f.kinds.join(', ') || 'no framework that is known here'}${f.ready ? '. It has a review page already: review/content.json' : ''}`], list = (name: string, l: string[], most = 12) => { if (l.length) L.push(`${name} (${l.length}):`, ...l.slice(0, most).map((x) => '  ' + x), ...(l.length > most ? [`  and ${l.length - most} more`] : [])); };
  list('How to run it', f.run); if (f.port) L.push(`Its address is probably http://localhost:${f.port}`); if (f.app.ios) L.push(`iOS app: ${f.app.ios}`); if (f.app.android) L.push(`Android app: ${f.app.android}`); if (f.app.schemes.length) L.push(`Links that open the app: ${f.app.schemes.map((s) => s + '://').join(' ')}`);
  list(`Screens, by ${f.from}`, f.screens.map((s) => `${s.url || s.id}  ${s.name}`), 40); list('Documents', f.docs.map((d) => `${d.file}  "${d.title}", ${d.words} words`), 20);
  const folders = (m: Map<string, string[]>) => [...m].sort((a, b) => b[1].length - a[1].length).map(([d, l]) => `${d}: ${l.length}`); list('Folders with pictures', folders(f.pictures)); list('Folders with sounds', folders(f.sounds)); list('Films', f.films); list('Words and translations', f.words); list('Colors and styles', f.colors);
  const maps = flowsIn(f.root, f.docs); list('Flow charts in documents', maps.map((d) => `${d.file}: ${d.charts.map((c) => c.name).join(', ')}`));
  const q = unknown(f); if (q.length) L.push('What this program can\'t tell. Look in the project first, then ask the person:', ...q.map((x) => '  ' + x)); return L.join('\n');
}

// ---- the first files
const REFRESH = `// Takes new pictures and builds the review page again: node review/refresh.mjs
// Words after the command go on to the pictures: node review/refresh.mjs --again pay
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), homes = ['.claude/skills', '.agents/skills', '.codex/skills', '.cursor/skills'];
const skill = [process.env.HUMAN_REVIEW_SKILL, ...[join(here, '..'), homedir()].flatMap((d) => homes.map((h) => join(d, h, 'human-review-loop')))].find((d) => d && existsSync(join(d, 'scripts/build.ts')));
if (!skill) { console.error('The skill is missing. Install it: npx skills add Nacabacu/human-review-loop'); process.exit(1); }
const run = (file, ...args) => spawnSync(process.execPath, [file, ...args], { cwd: here, stdio: 'inherit' }).status || 0, files = readdirSync(here).sort(), more = process.argv.slice(2); let bad = 0;
if (files.includes('make.ts')) bad ||= run('make.ts'); // your own script that writes content.json, if there is one
for (const f of files) if (/^(shots|phone)(-.*)?\\.json$/.test(f)) bad = run(join(skill, 'scripts', f.startsWith('phone') ? 'phone.ts' : 'shots.ts'), f, ...more) || bad;
process.exit(run(join(skill, 'scripts/build.ts'), 'content.json') || bad);
`;
function write(f: Found, fresh: boolean): string[] {
  const made: string[] = [], put = (name: string, x: unknown) => { const to = join(f.root, 'review', name); if (existsSync(to)) { made.push(`kept    review/${name} (it was there already)`); return; } writeFileSync(to, typeof x === 'string' ? x : JSON.stringify(x, null, 1) + '\n'); made.push(`written review/${name}`); };
  mkdirSync(join(f.root, 'review'), { recursive: true }); const parts: object[] = [], turn = 'Your turn', now = 'As it is now', behind = 'Behind it', app = isApp(f), used = new Set<string>(), id = (x: string) => { let k = x, n = 2; while (used.has(k)) k = `${x}-${n++}`; used.add(k); return k; };
  if (fresh) {
    put('idea.md', `# ${f.name}\n\n## What it is\n\n## Who it is for\n\n## What it must do first\n\n## What it will not do\n\n## How it should feel\n`); put('plan.md', '# Plan\n\n## First\n\n## Then\n\n## Not decided yet\n');
    parts.push({ id: 'decide', name: 'Decide', group: turn, say: 'Questions only you can answer.', items: [] }, { id: 'drafts', name: 'First drafts', group: turn, say: 'How it could look. Nothing is built yet.', layout: 'grid', items: [] }, { id: 'flow', name: 'The way through it', group: turn, say: 'Every step, before it is built.', flow: true, items: [] },
      { id: 'idea', name: 'Idea', group: behind, say: 'What it is, and what it is not.', file: 'idea.md' }, { id: 'plan', name: 'Plan', group: behind, say: 'What comes first, and what comes later.', file: 'plan.md' });
  } else {
    parts.push({ id: 'decide', name: 'Decide', group: turn, say: 'Questions only you can answer.', items: [] });
    const screens = f.screens.filter((s) => !s.needs).slice(0, 40).map((s) => ({ ...s, id: id(s.id) }));
    if (screens.length) parts.push({ id: 'screens', name: 'Screens', group: turn, say: 'Tick what is good, comment on the rest.', layout: 'grid', items: screens.map((s) => ({ id: 'P-' + s.id, name: s.name, tick: true, pics: app ? [`shots/${f.app.ios || !f.app.android ? 'ios' : 'android'}/${s.id}.png`] : [{ label: 'Computer', src: `shots/desktop/${s.id}.png` }, { label: 'Phone', src: `shots/phone/${s.id}.png` }] })) });
    if (app) put('phone.json', { out: 'shots', platform: f.app.ios || !f.app.android ? 'ios' : 'android', app: f.app.ios || f.app.android || '', build: '', screens: screens.map((s) => ({ id: s.id, open: f.app.schemes[0] ? `${f.app.schemes[0]}:/${s.url && s.url !== '/' ? s.url : '/'}` : '', wait: 1500 })), films: [] });
    else if (screens.length) put('shots.json', { out: 'shots', sizes: { desktop: [1280, 800], phone: [390, 844] }, pages: screens.map((s) => ({ id: s.id, url: f.from === 'HTML' ? '../' + s.url : `http://localhost:${f.port || 3000}${s.url}`, full: true })), films: [] });
    // nothing is cut off in silence: what a folder has beyond MOST is named by missing.ts, and by every build
    const MOST = 300, short = (x: string) => word(basename(x).replace(/\.\w+$/, '')), isIcon = (x: string) => /icon|logo/i.test(x), text = (x: string) => readFileSync(join(f.root, x), 'utf8');
    const folders = (m: Map<string, string[]>, keep = (_: string) => true) => inUse(m).map(([d, l]): [string, string[]] => [d, l.filter(keep)]).filter(([, l]) => l.length).sort((a, b) => b[1].length - a[1].length);
    const pictures = (icons: boolean) => folders(f.pictures, (x) => isIcon(x) === icons).map(([d, l]) => ({ id: 'a' + sha(d + (icons ? '/icons' : ''), 5), name: word(basename(d === '.' ? f.name : d)), layout: 'grid', maxSide: icons ? 200 : 500, items: l.slice(0, MOST).map((x) => ({ id: 'A-' + sha(x, 6), name: short(x), pics: ['../' + x] })) }));
    const art = pictures(false), icons = pictures(true), sound = folders(f.sounds).map(([d, l]) => ({ id: 's' + sha(d, 5), name: word(basename(d)), layout: 'grid', items: l.slice(0, MOST).map((x) => ({ id: 'S-' + sha(x, 6), name: short(x), sounds: [{ label: 'Play', src: '../' + x }] })) }));
    const flows = flowsIn(f.root, f.docs); if (flows.length === 1) parts.push({ id: 'flow', name: 'Flows', group: now, say: 'Every way through it.', flow: true, file: '../' + flows[0]!.file }); else if (flows.length) parts.push({ id: 'flow', name: 'Flows', group: now, say: 'Every way through it.', sections: flows.map((d) => ({ id: 'w' + sha(d.file, 5), name: word(basename(d.file).replace(/\.\w+$/, '')), flow: true, file: '../' + d.file })) });
    const colors = f.colors.map((x) => ({ id: 'L-' + sha(x, 6), name: `Colors in ${basename(x)}`, colors: [...new Map([...text(x).matchAll(/([A-Za-z][\w-]*)["']?\s*:\s*["']?(#[0-9a-fA-F]{6})\b/g)].map((m) => [m[1]!, m[2]!]))].slice(0, 60) })).filter((x) => x.colors.length);
    if (colors.length) parts.push({ id: 'look', name: 'Look', group: now, say: 'The colors it uses now.', items: colors });
    if (art.length) parts.push({ id: 'assets', name: 'Pictures', group: now, say: 'Every picture the project uses.', sections: art }); if (icons.length) parts.push({ id: 'icons', name: 'Icons and logo', group: now, say: 'Every icon the project uses.', sections: icons }); if (sound.length) parts.push({ id: 'sounds', name: 'Sounds', group: now, say: 'Press play.', sections: sound });
    const papers = (partId: string, name: string, say: string, docs: Found['docs']) => { if (docs.length === 1 && partId !== 'docs') parts.push({ id: partId, name, group: behind, say, file: '../' + docs[0]!.file }); else if (docs.length) parts.push({ id: partId, name, group: behind, say, sections: docs.map((d) => ({ id: 'd' + sha(d.file, 5), name: d.title.slice(0, 40), file: '../' + d.file })) }); };
    const kind = (d: { file: string }) => (/(^|[/_-])(decisions?|adrs?)([/_.-]|$)/i.test(d.file) ? 'decisions' : /(^|[/_-])(plans?|roadmap|todo)([/_.-]|$)/i.test(d.file) ? 'plans' : 'docs');
    papers('plans', 'Plans', 'Where it stands, and what is next.', f.docs.filter((d) => kind(d) === 'plans')); papers('decisions', 'Decisions', 'What was decided, and why.', f.docs.filter((d) => kind(d) === 'decisions')); papers('docs', 'Documents', 'Descriptions and research, as they are.', f.docs.filter((d) => kind(d) === 'docs'));
  }
  put('content.json', { project: f.name, parts }); put('refresh.mjs', REFRESH);
  const pack = join(f.root, 'package.json'); if (existsSync(pack)) {
    const t = readFileSync(pack, 'utf8'), scripts = JSON.parse(t).scripts; const m = t.match(/"scripts"\s*:\s*\{(\s*)(?=")/);
    if (scripts?.review) made.push('kept    package.json (it has a script called review already)'); else if (m) { writeFileSync(pack, t.slice(0, m.index! + m[0].length) + '"review": "node review/refresh.mjs",' + (m[1] || ' ') + t.slice(m.index! + m[0].length)); made.push('added   "review" to the scripts of package.json'); }
  }
  return made;
}

if (import.meta.main) start(() => {
  const { values: v, positionals: [folder = '.'] } = parseArgs({ allowPositionals: true, options: { write: { type: 'boolean' }, new: { type: 'boolean' }, json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } } });
  if (v.help) { console.log(readFileSync(import.meta.filename, 'utf8').split('\n').slice(1, 6).map((l) => l.slice(3)).join('\n')); return; }
  const f = look(folder); console.log(v.json ? JSON.stringify({ ...f, files: f.files.length, pictures: Object.fromEntries(f.pictures), sounds: Object.fromEntries(f.sounds) }, null, 1) : report(f));
  if (v.write) console.log('\n' + write(f, v.new ?? isNew(f)).join('\n') + '\n\nThis is only a start. Look at every line of review/content.json: leave out what nobody needs to see, add the open questions with your advice, and give each thing a name a person would use. Then see what a person still can\'t find on it: node ' + join(import.meta.dirname, 'missing.ts') + ' review/content.json');
});
