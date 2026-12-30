// The page at its private address: Send, drafts, the next round, and who may not come in. node tests/serve.test.ts
import { spawn } from 'node:child_process';
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { join } from 'node:path';
import { chrome, nap } from '../skills/human-review-loop/scripts/chrome.ts';
import { ok, run, script, test, type } from './lib.ts';

const b = await chrome(); let content = '';
const wait = (...more: string[]) => { // the command that the agent leaves running
  const p = spawn('node', [script('serve.ts'), content, ...more], { env: { ...process.env, HUMAN_REVIEW_OPEN: join(content, '../open.sh') } }), r = { out: '', code: null as number | null, link: '' }; for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { r.out += d; r.link ||= r.out.match(/http:\S+/)?.[0] || ''; }); p.on('close', (c) => (r.code = c)); return r;
};
const until = async (what: () => unknown, ms = 8000) => { for (const t = Date.now(); Date.now() - t < ms;) { if (await what()) return true; await nap(30); } return false; };
const get = (link: string, path: string, headers: Record<string, string> = {}, method = 'GET') => new Promise<number>((yes, no) => { const u = new URL(link); request({ host: u.hostname, port: u.port, path, method, headers }, (r) => { yes(r.statusCode!); r.destroy(); }).on('error', no).end(); });
const page = (text: string) => { writeFileSync(content, JSON.stringify({ project: 'T', parts: [{ id: 'p', name: 'P', items: [{ id: 'x', name: 'X', text, tick: true, links: [{ label: 'Notes', href: 'notes.md' }, { label: 'Program', href: 'run.command' }] }, { id: 'y', name: 'Y', tick: true }] }] })); run('build.ts', content); };
const see = (q: string) => b.js<string>(`document.querySelector(${JSON.stringify(q)})?.textContent || ''`), say = (id: string, t: string) => b.js(`document.querySelector('#i-${id} .talk')?.click(); review.flush(); ` + type(`document.querySelector('#i-${id} .say textarea')`, t));

await test(async (d) => {
  content = join(d, 'content.json'); writeFileSync(join(d, 'notes.md'), 'hello'); writeFileSync(join(d, 'run.command'), 'x'); writeFileSync(join(d, 'open.sh'), `#!/bin/sh\necho "$1" >> "${d}/opened"\n`); chmodSync(join(d, 'open.sh'), 0o755); page('one');
  const first = wait(); ok('it gives an address', await until(() => first.link), first.out); const { link } = first, own = new URL(link).host;
  // who may not come in
  ok('without the key nothing can be sent or read back', (await Promise.all([['/-/send', 'POST'], ['/-/draft', 'POST'], ['/-/open', 'POST'], ['/-/stop', 'POST'], ['/-/events'], ['/-/wait']].map(([p, m]) => get(link, p!, {}, m)))).every((c) => c === 403)); ok('under another name: no', (await get(link, new URL(link).pathname + new URL(link).search, { host: 'evil.example' })) === 403);
  const key = { 'x-key': new URL(link).searchParams.get('key')! }; ok('from another website: no', (await get(link, '/-/send', { ...key, origin: 'https://evil.example' }, 'POST')) === 403 && (await get(link, '/', { ...key, origin: 'http://' + own })) === 200); ok('nothing else is given out', (await get(link, '/content.json', key)) === 404 && (await get(link, '/../content.json', key)) === 404);
  // without the key it is the page as a file: only Copy
  const shows = () => b.js<string>(`['send', 'copy'].filter((k) => document.getElementById(k)?.checkVisibility()).join()`);
  for (const path of ['/', '/?key=wrong']) { await b.go(`http://${own}${path}`); await nap(300); await b.js(`review.open(review.data.parts[0]); document.querySelector('#i-y .good').click(); review.flush()`); ok('without the key: only Copy ' + path, (await shows()) === 'copy' && !(await b.js(`!!document.getElementById('live')`)) && (await see('#copy')) === 'Copy 1', await see('body')); await b.js('localStorage.clear()'); }
  writeFileSync(join(d, 'chat.html'), `<a href="${link}">page</a>`); await b.go(join(d, 'chat.html')); await b.js(`document.querySelector('a').click()`); ok('a link on another page leads to Send', await until(() => b.js<boolean>(`!!window.review && !!document.getElementById('live')`).catch(() => false)));
  // the person
  await b.size(1100, 800); await b.go(link); await nap(300); ok('the key leaves the address', !(await b.js<string>('location.href')).includes('key')); ok('the page speaks of Send', /press Send/.test(await see('.intro')));
  await b.js('review.open(review.data.parts[0])'); await say('x', 'warmer'); await b.js(`document.querySelector('#i-y .good').click()`); ok('it can be sent', (await see('#send')) === 'Send 2' && (await shows()) === 'send', await shows());
  ok('the project keeps the draft', await until(() => existsSync(join(d, '.live/draft.json')) && /warmer/.test(readFileSync(join(d, '.live/draft.json'), 'utf8')) && /"ok y"/.test(readFileSync(join(d, '.live/draft.json'), 'utf8'))));
  await b.js('localStorage.clear()'); await b.go(link); await nap(300); ok('another browser goes on where this one stopped', /warmer/.test(await b.js('review.answer().text')));
  await b.js('review.open(review.data.parts[0])'); await b.js(`[...document.querySelectorAll('.links a')].forEach((a) => a.click())`); ok('a file of the project opens from the disk, a program does not', await until(() => existsSync(join(d, 'opened'))) && /notes\.md/.test(readFileSync(join(d, 'opened'), 'utf8')) && !(await nap(200), /command/.test(readFileSync(join(d, 'opened'), 'utf8'))));
  await b.js(`document.getElementById('send').click()`); ok('Send ends the waiting command', await until(() => first.code !== null) && first.code === 0, first.out); ok('it prints the answer and saves the round', /→ warmer/.test(first.out) && /Round 1 is saved: 1 asked for, 1 approved/.test(first.out), first.out); ok('and leaves no copy behind', !/answer-/.test(run('serve.ts', '--help') && (await import('node:fs')).readdirSync(join(d, '.live')).join()));
  ok('the person sees that the agent is working', await until(async () => /Your agent is working on it/.test(await see('#hint'))), await see('#hint')); ok('and what was sent', /Sent\. warmer/.test(await see('#i-x'))); ok('with nothing left to send', (await b.js('review.answer().n')) === 0);
  // the next round
  run('answer.ts', content, '--did', 'x', 'Warmer now'); page('two'); ok('the page says that the next round is ready, and does not change by itself', await until(async () => /^Round 2 is ready\.\s*Show it$/.test(await see('.fresh'))) && (await b.js('review.data.round')) === 1, await see('.fresh'));
  ok('what was sent can not be brought back and sent twice', !(await b.js(`!!document.getElementById('back')`))); await b.js(`document.querySelector('.fresh button').click()`); ok('one press shows it', await until(async () => (await b.js('window.review?.data.round').catch(() => 0)) === 2)); await nap(200); await b.js('review.open(review.data.parts[0])'); ok('with what was done', /You said\s*warmer\s*I did\s*Warmer now/.test(await see('#i-x .news')), await see('#i-x .news'));
  await b.js(`document.querySelector('#i-x .talk').click(); review.flush(); document.querySelector('#i-x .say textarea').focus()`); await b.send('Input.insertText', { text: 'still cold' }); await nap(400); page('three'); ok('who is writing is not interrupted', await until(async () => /There is a newer version of this page\. Your 1 answer stays\./.test(await see('.fresh')))); await b.js(`document.querySelector('.fresh button').click()`); await nap(500); ok('and keeps the words', /still cold/.test(await b.js('review.answer().text')));
  // nobody waits
  await b.js('review.open(review.data.parts[0]); review.flush(); document.getElementById("send").click()'); ok('without an agent the page says what to do', await until(async () => /I sent my review/.test(await see('#hint'))), await see('#hint'));
  const late = wait(); ok('and the next command finds it', await until(() => late.code !== null) && /still cold/.test(late.out) && /Round 2 is saved/.test(late.out), late.out); ok('at the same address', late.link === link, late.link);
  const short = wait('--minutes', '0.01'); ok('it can wait for a limited time', await until(() => short.code !== null) && short.code === 0 && /Nothing was sent yet/.test(short.out), short.out);
  const [one, two] = [wait(), wait('--minutes', '5')]; await until(() => one.link && two.link); await nap(300);
  ok('it can be stopped', /has ended/.test(run('serve.ts', content, '--stop')) && await until(() => get(link, '/').then(() => false, () => true)).catch(() => true));
  ok('and who waits for it ends too', await until(() => one.code !== null && two.code !== null) && !one.code && !two.code && /was stopped/.test(one.out) && !/started again/.test(one.out + two.out), one.out + two.out); await nap(600); ok('without starting it again', !existsSync(join(d, '.live/server.json')));
  await say('x', 'after the end'); ok('a page without its server keeps the answers', await until(async () => /can't be reached/.test(await see('#hint'))) && /after the end/.test(await b.js('review.answer().text')), await see('#hint')); ok('and then Copy stands there instead of Send', (await shows()) === 'copy', await shows()); ok('no errors', !b.errors.length, b.errors);
}, async () => { if (existsSync(content)) run('serve.ts', content, '--stop'); await b.close(); });
