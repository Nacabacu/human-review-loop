#!/usr/bin/env node
// Shows the review page at a private address on this computer. The person presses Send, and you have the answer.
//   node serve.ts review/content.json              shows the page, waits until the person presses Send, saves the answer as the next round, prints it, and ends
//   node serve.ts review/content.json --open       also opens the page in the person's browser
//   node serve.ts review/content.json --minutes 9  waits no longer than that. Run it again to go on waiting
//   node serve.ts review/content.json --take-over  listens instead of the agent that does it now. Only when the person says so
//   node serve.ts review/content.json --stop       ends the server, and every command that waits for it. It also ends by itself after 12 hours without anybody
// Only one command listens to a page: two agents would both start on the same answer. A second one is told so, and ends.
// Start it in the background if your tool wakes you when a command ends, and again as soon as it has ended: people press Send more than once. Build the page first, and leave the server alone between rounds:
// an open page shows the next round by itself after build.ts. What the person writes is kept in review/.live/ while they write.
// Only this computer can reach the page. With the key in the address it has Send. Without it, it is the same page with Copy, and it sees no draft. Nothing is sent anywhere else.
import { spawn } from 'node:child_process';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { dirname, extname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { take } from './answer.ts';
import { nap } from './chrome.ts';
import { start, Stop, unread } from './common.ts';

type Running = { port: number; key: string; pid: number };
const HOST = '127.0.0.1', IDLE = 12 * 3600e3;
const places = (content: string) => { const base = dirname(resolve(content)), live = join(base, '.live'); return { base, live, page: join(base, 'human-review.html'), draft: join(live, 'draft.json'), running: join(live, 'server.json') }; };
type Places = ReturnType<typeof places>;

// ---- the server
/** The page. Who came with the key gets the draft that the project keeps, and Send. Anybody else on this computer gets what the file has: Copy. */
function pageOf(at: Places, known: boolean): string {
  if (!known) return readFileSync(at.page, 'utf8');
  let draft: unknown = null; try { draft = JSON.parse(readFileSync(at.draft, 'utf8')); } catch { /* none yet */ }
  const live = `<script type="application/json" id="live">${JSON.stringify({ draft }).replace(/</g, '\\u003c')}</script>\n`, data = '<script type="application/json" id="data">';
  return readFileSync(at.page, 'utf8').replace(data, () => live + data);
}
const body = (r: IncomingMessage, most: number) => new Promise<string>((yes, no) => {
  const parts: Buffer[] = []; let size = 0; r.on('data', (d: Buffer) => { size += d.length; if (size > most) { no(new Error('too large')); r.destroy(); } else parts.push(d); }); r.on('end', () => yes(Buffer.concat(parts).toString('utf8'))); r.on('error', no);
});
const OPENS = new Set(['.html', '.htm', '.md', '.txt', '.pdf', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.json', '.csv']);
const alive = (pid: number) => { try { process.kill(pid, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code === 'EPERM'; } };
/** Opens a file that the page links to, the way a double click does. Only files that the page itself names, and never a program. */
function openFile(at: Places, href: string): boolean {
  const data = JSON.parse(readFileSync(at.page, 'utf8').match(/id="data">(.*?)<\/script>/s)![1]!), links = new Set(data.parts.flatMap((p: any) => p.sections.flatMap((s: any) => s.items.flatMap((i: any) => (i.links || []).map((l: any) => l.href)))));
  if (!links.has(href)) return false; const url = new URL(href, 'file://' + at.base.replaceAll('\\', '/').replace(/^(?!\/)/, '/') + '/'), file = resolve(at.base, decodeURIComponent(href.replace(/[?#].*$/, '')));
  if (url.protocol !== 'file:' || !OPENS.has(extname(file).toLowerCase()) || !existsSync(file)) return false; return show(/\.html?$/i.test(file) ? url.href : file);
}
function show(what: string): boolean {
  const [cmd, args] = process.platform === 'darwin' ? ['open', [what]] : process.platform === 'win32' ? ['rundll32', ['url.dll,FileProtocolHandler', what]] : ['xdg-open', [what]];
  if (process.env.HUMAN_REVIEW_OPEN) return !spawn(process.env.HUMAN_REVIEW_OPEN, [what], { stdio: 'ignore' }).on('error', () => {}).killed; // for the tests
  spawn(cmd as string, args as string[], { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); return true;
}

async function serve(content: string, port: number): Promise<void> {
  const at = places(content), key = randomBytes(24).toString('base64url'), pages = new Set<ServerResponse>(), waiting = new Set<ServerResponse>(); let who: { pid: number; since: number; r: ServerResponse } | null = null, seen = Date.now(), built = existsSync(at.page) ? statSync(at.page).mtimeMs : 0;
  mkdirSync(at.live, { recursive: true }); writeFileSync(join(at.live, '.gitignore'), '*\n');
  const right = (k: string | undefined) => { const [a, b] = [k || '', key].map((x) => createHash('sha256').update(x).digest()); return timingSafeEqual(a!, b!); };
  const server = createServer(async (q, r) => {
    const own = [`${HOST}:${port}`, `localhost:${port}`], url = new URL(q.url || '/', 'http://' + own[0]), cookie = `human-review-${port}`, mine = (q.headers.cookie || '').split(/;\s*/).find((c) => c.startsWith(cookie + '='))?.slice(cookie.length + 1);
    const say = (code: number, text = '', type = 'text/plain') => { r.writeHead(code, { 'content-type': type + '; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' }).end(text); };
    // another website must not reach this through the person's browser: the name must be ours, and so must the page that asks
    if (!own.includes(q.headers.host || '') || (q.headers.origin && !own.some((h) => q.headers.origin === 'http://' + h))) return say(403, 'not from here');
    if (url.pathname === '/' && right(url.searchParams.get('key') || undefined)) { r.writeHead(302, { location: '/', 'set-cookie': `${cookie}=${key}; HttpOnly; SameSite=Lax; Path=/`, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' }).end(); return; }
    const known = right(mine) || right(q.headers['x-key'] as string | undefined), what = `${q.method} ${url.pathname}`; if (!known && what !== 'GET /') return say(403, 'not from here');
    seen = Date.now();
    try {
      if (what === 'GET /') {
        if (!existsSync(at.page)) return say(404, 'The page is not built yet.');
        r.setHeader('content-security-policy', "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; media-src data:; font-src data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"); return say(200, pageOf(at, known), 'text/html');
      }
      if (what === 'GET /-/events') { r.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' }).write(': hello\n\n'); pages.add(r); r.on('close', () => pages.delete(r)); return; }
      if (what === 'GET /-/wait') {
        // one listens. It keeps its place until its command has ended, so that nobody else reads an answer that it is saving
        const pid = Number(url.searchParams.get('pid')) || 0, other = () => (who && who.pid !== pid && (waiting.has(who.r) || alive(who.pid)) ? who : null); let now = other();
        if (now && url.searchParams.has('take')) { if (waiting.delete(now.r)) { now.r.end('taken'); now = null; } else for (let n = 0; n < 100 && (now = other()); n++) await nap(100); }
        if (now) return say(200, 'busy ' + now.since);
        who = { pid, since: who?.pid === pid ? who.since : Date.now(), r }; r.writeHead(200, { 'cache-control': 'no-store' }).write(' '); waiting.add(r); r.on('close', () => waiting.delete(r)); if (unread(at.base).length) r.end('sent'); return;
      }
      if (what === 'POST /-/draft') { const text = await body(q, 5e6); JSON.parse(text); writeFileSync(at.draft + '.new', text); renameSync(at.draft + '.new', at.draft); return say(200, '{}', 'application/json'); }
      if (what === 'POST /-/send') {
        const text = await body(q, 2e6); if (!text.trim()) return say(400); const heard = waiting.size > 0, to = join(at.live, `answer-${Date.now()}.txt`); writeFileSync(to + '.new', text); renameSync(to + '.new', to);
        for (const w of waiting) w.end('sent'); return say(200, JSON.stringify({ heard }), 'application/json');
      }
      if (what === 'POST /-/open') return openFile(at, await body(q, 1e4)) ? say(200, '{}', 'application/json') : say(404);
      if (what === 'POST /-/stop') { await Promise.race([Promise.all([...waiting].map((w) => new Promise<void>((y) => w.end('stopped', y)))), nap(1000)]); say(200, '{}', 'application/json'); return end(); } // who waits must not start it again
      say(404);
    } catch { if (!r.headersSent) say(400); }
  });
  const end = () => { try { if (JSON.parse(readFileSync(at.running, 'utf8')).pid === process.pid) rmSync(at.running); } catch { /* gone already */ } for (const r of [...pages, ...waiting]) r.end(); server.close(); server.closeAllConnections(); process.exit(0); };
  await new Promise<void>((yes, no) => { server.once('error', no); server.listen(port, HOST, yes); });
  writeFileSync(at.running, JSON.stringify({ port, key, pid: process.pid } satisfies Running), { mode: 0o600 });
  for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, end);
  setInterval(() => {
    if (!existsSync(at.base)) return end(); if (pages.size || waiting.size) seen = Date.now(); else if (Date.now() - seen > IDLE) return end();
    const now = existsSync(at.page) ? statSync(at.page).mtimeMs : built; if (now === built) return; built = now; if (!pages.size) return;
    const round = readFileSync(at.page, 'utf8').match(/"round":(\d+),"news"/)?.[1] || 1; for (const r of pages) r.write(`event: new\ndata: ${round}\n\n`);
  }, 300);
}

// ---- the command
const ask = (s: Running, path: string, method = 'GET') => fetch(`http://${HOST}:${s.port}/-/${path}`, { method, headers: { 'x-key': s.key } });
async function running(at: Places): Promise<Running | null> {
  try { const s: Running = JSON.parse(readFileSync(at.running, 'utf8')); return (await ask(s, 'ping', 'HEAD')).status === 404 ? s : null; } catch { return null; }
}
async function begin(content: string, at: Places, wish?: number): Promise<Running> {
  const now = await running(at); if (now) return now;
  // the same project gets the same port each time, when it is free
  const first = wish ?? 41000 + parseInt(createHash('sha1').update(at.base).digest('hex').slice(0, 6), 16) % 8000; let words = '';
  for (let port = first; port < first + (wish ? 1 : 12); port++) {
    rmSync(at.running, { force: true }); const child = spawn(process.execPath, [import.meta.filename, resolve(content), '--serve', String(port)], { detached: true, stdio: ['ignore', 'ignore', 'ignore'], windowsHide: true }); let gone = false; child.on('exit', () => (gone = true)); child.unref();
    for (let n = 0; n < 200 && !gone; n++) { const s = await running(at); if (s) return s; await nap(50); }
    words = `port ${port} is in use`;
  }
  throw new Stop(`The server did not start: ${words}`);
}

if (import.meta.main) start(async () => {
  const { values: v, positionals: [content] } = parseArgs({ allowPositionals: true, options: { open: { type: 'boolean' }, minutes: { type: 'string' }, port: { type: 'string' }, stop: { type: 'boolean' }, 'take-over': { type: 'boolean' }, serve: { type: 'string' }, help: { type: 'boolean', short: 'h' } } });
  if (v.help || !content) { console.log(readFileSync(import.meta.filename, 'utf8').split('\n').slice(1, 11).map((l) => l.slice(3)).join('\n')); return; }
  if (v.serve) return serve(content, Number(v.serve)); const at = places(content);
  if (v.stop) { const s = await running(at); if (s) await ask(s, 'stop', 'POST').catch(() => {}); console.log(s ? 'The server has ended' : 'No server is running'); return; }
  if (!existsSync(at.page)) throw new Stop(`There is no page yet. First: node build.ts ${content}`);
  const until = v.minutes ? Date.now() + Number(v.minutes) * 60e3 : Infinity; let s = await begin(content, at, v.port ? Number(v.port) : undefined);
  const link = `http://${HOST}:${s.port}/?key=${s.key}`; let over = !!v['take-over'], told = false; if (v.open) show(link);
  const tell = () => { if (!told) console.log(`${link}\nGive this address to the person. Waiting for Send ...`); told = true; };
  for (;;) {
    const left = until - Date.now(); if (left <= 0) { console.log('Nothing was sent yet. The page stays open. Run this again to go on waiting'); process.exit(0); }
    let word = ''; try {
      const r = await fetch(`http://${HOST}:${s.port}/-/wait?pid=${process.pid}${over ? '&take' : ''}`, { headers: { 'x-key': s.key }, ...(left < Infinity ? { signal: AbortSignal.timeout(left) } : {}) }); if (!r.headers.has('content-type')) { over = false; tell(); } word = (await r.text()).trim();
    } catch { /* time is up, or the server ended */ }
    if (word.startsWith('busy')) {
      console.log(`${link}\nNOT LISTENING: another command listens to this page already, since ${new Date(Number(word.slice(5))).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}. Is it your own? Then all is well, leave it. Is it another agent? Then the answers go to that one: don't start this again, and tell the person. Only if the person wants you to listen instead: add --take-over`); process.exit(1);
    }
    if (word === 'taken') { console.log('Another agent has taken over and listens to this page now. Don\'t start this command again unless the person asks you to'); process.exit(0); }
    if (word === 'stopped' || !existsSync(at.base)) { console.log('The server was stopped, so nothing waits for Send any more'); process.exit(0); }
    if (unread(at.base).length) break;
    if (until > Date.now()) { await nap(300); if (!(await running(at))) { s = await begin(content, at, s.port); console.log(`The server was started again: http://${HOST}:${s.port}/?key=${s.key}`); } }
  }
  for (let f; (f = unread(at.base)[0]);) { const file = join(at.live, f), text = readFileSync(file, 'utf8'); console.log(`\nThe person has sent this:\n\n${text}`); await take(content, text); rmSync(file); } // it stays when saving fails
  console.log('\nNothing waits for Send now, and the person can go on with the page. If your tool wakes you when a command ends, start this command again in the background NOW, before you work on the answer');
  process.exit(0);
});
