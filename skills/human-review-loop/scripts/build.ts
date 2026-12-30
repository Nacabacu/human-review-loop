#!/usr/bin/env node
// Builds the review page: one HTML file with everything in it, from one content file.
//   node build.ts review/content.json                     writes review/human-review.html beside it
//   node build.ts review/content.json -o somewhere.html
//   node build.ts review/content.json --check             only checks the content, and whether the page is older than what it shows
// The format is in references/format.md. Paths in the content file are relative to that file.
// Needs only Node 22.18 or newer. With Chrome, Chromium or Edge, pictures become small WebP files; without one they go in as they are.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { escape, moment, readContent, sha, start, Stop, writeSafely, sayUnread } from './common.ts';
import { Content } from './content.ts';
import { itemsOf, putOnPage, remember, explain, type Answered } from './rounds.ts';
import { inShort } from './missing.ts';
import type { PageData } from './types.ts';

const ASSETS = join(import.meta.dirname, '../assets'), HELP = readFileSync(import.meta.filename, 'utf8').split('\n').slice(1, 7).map((l) => l.slice(3)).join('\n');

/** What was saved after the page was built. Screenshots are only as new as the day they were taken: this can't see that the product has changed. */
function newer(page: string, file: string, c: Content): string[] {
  const rounds = join(c.base, 'rounds'), used = [file, ...[...c.media.jobs.values()].map((j) => j.file),
    ...c.raw.parts.flatMap((p: any) => [p, ...(p.sections || [])]).filter((s: any) => s.file).map((s: any) => join(c.base, s.file)),
    ...(existsSync(rounds) ? readdirSync(rounds).filter((f) => f.endsWith('.json')).map((f) => join(rounds, f)) : [])];
  const built = statSync(page).mtimeMs; return [...new Set(used.filter((f) => existsSync(f) && statSync(f).mtimeMs > built).map((f) => relative(c.base, f)))].sort();
}

export async function build(file: string, { out, check = false }: { out?: string; check?: boolean } = {}): Promise<string> {
  file = resolve(file); const base = dirname(file), content = readContent(file), c = new Content(content, base), { parts, media, errors, warnings } = c, page = resolve(out || join(base, 'human-review.html'));
  const theme = c.theme(); if (!parts.length) errors.push('there is nothing to show');
  c.ledger(!errors.length && !check);
  try {
    const now: Answered = errors.length ? { round: 1, news: '', unchecked: '', marks: {}, settled: [] } : await putOnPage(parts, media, base, warnings);
    const codes = errors.length ? { past: [], lost: [], other: [] } : explain(parts, c.past, media, base, now.settled), odd = codes.other, few = (l: string[]) => l.slice(0, 8).join('; ') + (l.length > 8 ? ` and ${l.length - 8} more` : ''), gaps = errors.length ? '' : inShort(content, base); if (gaps) warnings.push(gaps); if (c.still.length) warnings.push(`about something that moves, and without a film: ${c.still.slice(0, 12).join(', ')}${c.still.length > 12 ? ` and ${c.still.length - 12} more` : ''}. A person can't judge that from a picture. Film it before and after ("videos"), or say why not: {"label": "Before", "src": null, "why": "…"}`); if (odd.length) warnings.push(`codes in texts that are not on this page: ${few(odd)}. If one means a question or a thing from somewhere else, say in "past" what it was`);
    if (codes.lost.length) errors.push(`nobody can know what these codes are, and the page has no such thing: ${few(codes.lost)}. Say it in words, or say in "past" what each was: {"id": "…", "name": "the question", "answer": "what was chosen", "later": "what changed it"}. Is it no code at all, such as a paper size: {"id": "…", "plain": true}`);
    for (const w of warnings) console.log('look at:', w);
    if (errors.length) { console.log(errors.map((e) => 'WRONG: ' + e).join('\n')); throw new Stop('The page was not built'); }
    const n = itemsOf(parts).length;
    if (check) {
      const late = existsSync(page) ? newer(page, file, c) : null; console.log(`the content is right: ${parts.length} parts, ${n} things`);
      console.log(!late ? 'no page yet' : !late.length ? 'the page is as new as its content' : `the page is out of date. Newer than it: ${late.slice(0, 5).join(', ')}${late.length > 5 ? ` and ${late.length - 5} more` : ''}`); return page;
    }
    await media.run();
    for (const p of [...codes.past.flatMap((x) => x.pic || []), ...itemsOf(parts).flatMap((i) => [...(i.pics || []), ...Object.values(i.options || {}).flatMap((o) => o.pic || []), ...(i.said || []).flatMap((s) => s.pic || []), ...(i.chosen ? [i.chosen] : [])])]) if (p.src) Object.assign(p, media.info.get(p.src));
    const order = [...new Set(parts.map((p) => p.group))]; parts.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
    let code = sha(JSON.stringify([now.round, now.marks, parts, ...(codes.past.length ? [codes.past] : []), ...(now.settled.length ? [now.settled] : [])]), 6); if (/^\d+$/.test(code)) code = 'f' + code.slice(1); // a name of digits only would lose its place in shown.json
    const title = content.title || content.project + ': review', data: PageData = {
      project: content.project, id: content.id || content.project.toLowerCase().replace(/[^\p{L}\p{N}_]+/gu, '-').replace(/^-+|-+$/g, ''), title, lang2: content.lang2 || '',
      intro: content.intro || '',
      made: moment(), parts, round: now.round, news: now.news, code, ...(now.unchecked ? { unchecked: now.unchecked } : {}), ...(content.leftOut?.length ? { leftOut: content.leftOut.map((l: { what: string; why: string }) => [l.what, l.why]) } : {}), ...(codes.past.length ? { past: codes.past } : {}), ...(now.settled.length ? { settled: now.settled } : {}) };
    const safe = (x: unknown) => JSON.stringify(x).replace(/</g, '\\u003c'), asset = (f: string) => readFileSync(join(ASSETS, f), 'utf8');
    const fill: Record<string, string> = { LANG: escape(content.lang || 'en'), TITLE: escape(title), CSS: asset('page.css').replace(/%%(\w+)%%/g, (_, k) => theme[k]!), DATA: safe(data), MEDIA: safe(media.out), JS: asset('page.js') };
    writeSafely(page, asset('page.html').replace(/%%(LANG|TITLE|CSS|DATA|MEDIA|JS)%%/g, (_, k) => fill[k]!)); remember(base, code, now.marks);
    const size = statSync(page).size / 1e6; console.log(`${page}\n${parts.length} parts, ${n} things, ${Object.keys(media.out).length} files inside, ${size.toFixed(1)} MB`);
    if (now.news) console.log(`round ${now.round}: ${now.news}`);
    if (now.settled.length) console.log(`done as asked, so the page only lists it: ${now.settled.map((s) => s.of).join(' ')}`);
    if (c.placed[1]) console.log(`${c.placed[0]} of ${c.placed[1]} texts stand under a picture of their screen`);
    if (media.full) console.log(`look at: pictures went in at full size (${media.full})`);
    if (size > 25) console.log('look at: over 25 MB is slow to send and to open on a phone. Lower maxSide or quality, or leave parts out');
    return page;
  } finally { await media.close(); }
}

if (import.meta.main) start(async () => {
  const { values: v, positionals: [file] } = parseArgs({ allowPositionals: true, options: { out: { type: 'string', short: 'o' }, check: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } } });
  if (v.help || !file) { console.log(HELP); if (!file && !v.help) process.exitCode = 2; return; }
  await build(file, { ...(v.out ? { out: v.out } : {}), check: !!v.check }); sayUnread(dirname(resolve(file)));
});
