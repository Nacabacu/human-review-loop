// Makes skills/human-review-loop/assets/page.js from page/src. Run "npm run page" after a change there; "--check" only says whether it was forgotten.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { compile, compileModule } from 'svelte/compiler';

const src = join(import.meta.dirname, 'src'), out = join(import.meta.dirname, '../skills/human-review-loop/assets/page.js');
// Every part, section and thing is drawn anew when another is opened ({#key} in App.svelte), so reading a prop once is meant
const warningFilter = (w: { code: string }) => w.code !== 'state_referenced_locally';
const strip = async (code: string) => (await (await import('esbuild')).transform(code, { loader: 'ts', target: 'es2022', tsconfigRaw: { compilerOptions: { verbatimModuleSyntax: true } } })).code;
const result = await build({
  entryPoints: [join(src, 'main.ts')], bundle: true, minify: true, write: false, format: 'iife', target: ['chrome123', 'safari17.5', 'firefox121'], legalComments: 'none', charset: 'utf8', conditions: ['browser', 'production', 'svelte'],
  banner: { js: '// The review page. Made by page/build.ts from the Svelte files in page/src of github.com/Nacabacu/human-review-loop. Change those, not this file.' },
  plugins: [{ name: 'svelte', setup(b) {
    b.onLoad({ filter: /\.svelte$/ }, (a) => { const r = compile(readFileSync(a.path, 'utf8'), { filename: basename(a.path), generate: 'client', warningFilter }); for (const w of r.warnings) console.log(`${w.filename}: ${w.message}`); return { contents: r.js.code, loader: 'js', resolveDir: src }; });
    b.onLoad({ filter: /\.svelte\.ts$/ }, async (a) => ({ contents: compileModule(await strip(readFileSync(a.path, 'utf8')), { filename: basename(a.path), generate: 'client' }).js.code, loader: 'js', resolveDir: src }));
  } }],
});
// a script inside an HTML file must not hold these
const code = result.outputFiles[0]!.text.replace(/<(?=\/?script|!--)/gi, '\\x3c');
if (process.argv.includes('--check')) { const same = readFileSync(out, 'utf8') === code; console.log(same ? 'page.js is up to date' : 'page.js is older than page/src: run "npm run page"'); process.exitCode = same ? 0 : 1; }
else { writeFileSync(out, code); console.log(`${out}: ${(code.length / 1024).toFixed(0)} KB`); }
