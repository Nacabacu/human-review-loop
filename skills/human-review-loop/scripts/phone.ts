#!/usr/bin/env node
// Takes pictures and films of an app in the iOS Simulator or the Android Emulator, for the review page.
//   node phone.ts review/phone.json                 a film that is there already is kept
//   node phone.ts review/phone.json --before pay    puts the film of now aside as pay-before, to do before you change what it shows
//   node phone.ts review/phone.json --again pay     films this one again, because what it shows has changed
// {"out": "shots", "platform": "ios", "device": "iPhone 17e", "app": "com.example.noodles", "build": "../build/Noodles.app", "schemes": ["light", "dark"],
//  "screens": [{"id": "home"}, {"id": "cart", "open": "noodles://cart", "wait": 1500}, {"id": "paid", "args": ["-screen", "paid"]}, {"id": "menu", "run": "maestro --device $DEVICE test open-menu.yaml"}],
//  "films": [{"id": "pay", "open": "noodles://cart", "run": "maestro --device $DEVICE test pay.yaml"}, {"id": "swipe", "seconds": 12}]}
// Paths are relative to that file. Pictures: out/ios/<id>.png or out/android/<id>.png, with -dark for the second scheme. Films: out/ios/<id>.mp4
// "device" is a name or an id. Without it there must be exactly one that is running. One that this program starts is also shut down by it. "build" (.app or .apk) is installed first.
// Each screen starts the app anew. "args" go to the app (iOS: launch arguments, Android: extras for "am start"), "open" is a link into the app, and "run" is a command that brings it into the state you want. $DEVICE is the id.
// A film runs while "run" runs. Without "run" it takes "seconds": use the app yourself in that time.
// The clock says 9:41 and the battery is full, so that two pictures of the same screen are the same. Afterwards the clock and light or dark are as they were.
// Real phones are left alone, because they may show private things. An Android phone is used only when "device" names it.
import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { chrome, findChrome, nap } from './chrome.ts';
import { start, Stop } from './common.ts';
import { shrink } from './film.ts';
import { lookTheSame, readPng } from './png.ts';

type Screen = { id: string; open?: string; args?: string[]; run?: string; wait?: number };
type Film = Screen & { seconds?: number };
type Config = { out?: string; platform?: 'ios' | 'android'; device?: string; app?: string; build?: string; schemes?: ('light' | 'dark')[]; screens?: Screen[]; films?: Film[] };
type Phone = {
  id: string; name: string; install: (file: string) => void; tidy: () => void; back: () => void; scheme: (s: 'light' | 'dark') => void;
  launch: (app: string, s: Screen) => void; shot: () => Buffer; record: (to: string) => Promise<() => Promise<void>>;
};
const sh = (cmd: string, args: string[], ms = 120000): Buffer => {
  const r = spawnSync(cmd, args, { maxBuffer: 1e9, timeout: ms }); if (r.error) throw new Stop((r.error as NodeJS.ErrnoException).code === 'ENOENT' ? `${cmd} is not installed` : `${cmd} ${args.slice(0, 4).join(' ')}: ${r.error.message}`);
  if (r.status) throw new Error(`${cmd} ${args.slice(0, 5).join(' ')}: ${(r.stderr.toString() || r.stdout.toString()).trim().split('\n').slice(0, 3).join(' ')}`); return r.stdout;
};
// a busy simulator sometimes takes too long the first time
const twice = (f: () => unknown) => { try { f(); } catch (e) { if (!/timed out|code=60\b/i.test((e as Error).message)) throw e; f(); } };
const quiet = (f: () => unknown) => { try { f(); } catch { /* going on is better than stopping here */ } };
const pick = <T extends { id: string; name: string }>(all: T[], on: T[], wish: string | undefined, what: string): T => {
  const names = (l: T[]) => l.map((d) => `${d.name} (${d.id})`).join(', ') || 'none'; if (wish) { const l = all.filter((d) => d.id === wish || d.name === wish), d = l.find((x) => on.includes(x)) || l[0]; if (!d) throw new Stop(`There is no ${what} called ${wish}. There are: ${names(all.slice(0, 20))}`); return d; }
  if (on.length === 1) return on[0]!; throw new Stop(on.length ? `More than one ${what} is running: ${names(on)}. Say which one with "device"` : `No ${what} is running. Say which one to start with "device": ${names(all.slice(0, 20))}`);
};

// ---- iOS
function ios(wish?: string): Phone {
  const sim = (...a: string[]) => sh('xcrun', ['simctl', ...a]), list: { devices: Record<string, { udid: string; name: string; state: string }[]> } = JSON.parse(sim('list', 'devices', 'available', '-j').toString());
  const all = Object.entries(list.devices).filter(([k]) => /iOS/.test(k)).reverse().flatMap(([, l]) => l).map((d) => ({ id: d.udid, name: d.name, on: d.state === 'Booted' })), d = pick(all, all.filter((x) => x.on), wish, 'iOS Simulator');
  if (!d.on) { sim('boot', d.id); sh('xcrun', ['simctl', 'bootstatus', d.id, '-b'], 400000); } const look = sim('ui', d.id, 'appearance').toString().trim(); let app = '';
  return {
    id: d.id, name: d.name, install: (f) => sim('install', d.id, f), scheme: (s) => sim('ui', d.id, 'appearance', s),
    tidy: () => quiet(() => sim('status_bar', d.id, 'override', '--time', '9:41', '--batteryState', 'charged', '--batteryLevel', '100', '--wifiBars', '3', '--cellularBars', '4')),
    back: () => { quiet(() => sim('status_bar', d.id, 'clear')); if (/^(light|dark)$/.test(look)) quiet(() => sim('ui', d.id, 'appearance', look)); if (!d.on) quiet(() => sim('shutdown', d.id)); else if (app) quiet(() => sim('terminate', d.id, app)); },
    launch: (a, s) => { app = a; if (a) twice(() => sim('launch', '--terminate-running-process', d.id, a, ...(s.args || []))); if (s.open) twice(() => sim('openurl', d.id, s.open!)); },
    shot: () => { const f = join(TMP, 'shot.png'); sim('io', d.id, 'screenshot', '--type=png', f); return readFileSync(f); },
    record: async (to) => {
      const p = spawn('xcrun', ['simctl', 'io', d.id, 'recordVideo', '--codec=h264', '--force', to]); let said = '', gone = false; p.stderr.on('data', (x) => (said += x)); const end = new Promise<void>((r) => p.on('close', () => { gone = true; r(); }));
      for (let n = 0; n < 300 && !/Recording started/.test(said) && !gone; n++) await nap(50); if (!/Recording started/.test(said)) { p.kill('SIGINT'); throw new Error('the recording did not start: ' + said.trim()); }
      return async () => { p.kill('SIGINT'); await end; };
    },
  };
}

// ---- Android
function android(wish?: string): Phone {
  const sdk = [process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT, join(process.env.HOME || '', 'Library/Android/sdk'), join(process.env.HOME || '', 'Android/Sdk')].find((p) => p && existsSync(join(p, 'platform-tools'))), adb = process.env.ADB || (sdk ? join(sdk, 'platform-tools/adb') : 'adb');
  const all = sh(adb, ['devices', '-l']).toString().split('\n').slice(1).map((l) => l.match(/^(\S+)\s+device\b(?:.*model:(\S+))?/)).filter((m) => m !== null).map((m) => ({ id: m[1]!, name: (m[2] || m[1]!).replaceAll('_', ' ') })), d = pick(all, all.filter((x) => x.id.startsWith('emulator-')), wish, 'Android Emulator');
  const on = (...a: string[]) => sh(adb, ['-s', d.id, ...a]), shell = (...a: string[]) => on('shell', ...a).toString().trim(), quote = (t: string) => `'${t.replaceAll("'", `'\\''`)}'`, demo = (...a: string[]) => quiet(() => shell('am', 'broadcast', '-a', 'com.android.systemui.demo', ...a));
  const allowed = shell('settings', 'get', 'global', 'sysui_demo_allowed'), night = shell('cmd', 'uimode', 'night').match(/yes|no|auto/)?.[0]; let app = '';
  return {
    id: d.id, name: d.name, install: (f) => on('install', '-r', f), scheme: (s) => shell('cmd', 'uimode', 'night', s === 'dark' ? 'yes' : 'no'),
    tidy: () => { quiet(() => shell('settings', 'put', 'global', 'sysui_demo_allowed', '1')); demo('-e', 'command', 'enter'); demo('-e', 'command', 'clock', '-e', 'hhmm', '0941'); demo('-e', 'command', 'battery', '-e', 'level', '100', '-e', 'plugged', 'false'); demo('-e', 'command', 'notifications', '-e', 'visible', 'false'); },
    back: () => { demo('-e', 'command', 'exit'); quiet(() => (allowed === 'null' ? shell('settings', 'delete', 'global', 'sysui_demo_allowed') : shell('settings', 'put', 'global', 'sysui_demo_allowed', allowed))); if (night) quiet(() => shell('cmd', 'uimode', 'night', night)); if (app) quiet(() => shell('am', 'force-stop', app)); },
    launch: (a, s) => {
      app = a; if (a) { shell('am', 'force-stop', a); const main = shell('cmd', 'package', 'resolve-activity', '--brief', a).split('\n').at(-1)!.trim(); if (!main.includes('/')) throw new Error(`${a} is not installed`); shell('am', 'start', '-W', '-n', main, ...(s.args || []).map(quote)); }
      if (s.open) shell('am', 'start', '-W', '-a', 'android.intent.action.VIEW', '-d', quote(s.open), ...(a ? [a] : []));
    },
    shot: () => on('exec-out', 'screencap', '-p'),
    record: async (to) => {
      const there = '/sdcard/human-review.mp4', p = spawn(adb, ['-s', d.id, 'shell', 'screenrecord', '--bit-rate', '6000000', there]), end = new Promise<void>((r) => p.on('close', () => r())); await nap(700);
      return async () => { quiet(() => shell('pkill', '-INT', 'screenrecord')); await Promise.race([end, nap(8000)]); p.kill(); await nap(300); on('pull', there, to); quiet(() => shell('rm', there)); };
    },
  };
}

const TMP = mkdtempSync(join(tmpdir(), 'human-review-phone-'));
if (import.meta.main) start(async () => {
  const { values, positionals: [file] } = parseArgs({ allowPositionals: true, options: { again: { type: 'string', multiple: true }, before: { type: 'string', multiple: true } } }); if (!file) throw new Stop('node phone.ts <phone.json> [--before film] [--again film]');
  const c: Config = JSON.parse(readFileSync(file, 'utf8')), base = dirname(resolve(file)), kind = c.platform || 'ios', out = resolve(base, c.out || 'shots'), schemes = c.schemes?.length ? c.schemes : ['light' as const], again = values.again || [], before = values.before || []; let bad = 0, n = 0, films = 0, kept = 0;
  if (kind === 'ios' && process.platform !== 'darwin') throw new Stop('The iOS Simulator runs only on a Mac'); if (!c.app && !(c.screens || []).every((s) => s.open)) throw new Stop('"app" is missing: the bundle id (iOS) or the package (Android)');
  const phone = kind === 'ios' ? ios(c.device) : android(c.device), env = { ...process.env, DEVICE: phone.id }, fail = (what: string, e: unknown) => { bad++; console.log('FAIL', what, (e as Error).message.split('\n')[0]); };
  let over = false; const back = () => { if (over) return; over = true; phone.back(); rmSync(TMP, { recursive: true, force: true }); }; for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => { back(); process.exit(1); });
  const run = (cmd: string) => new Promise<void>((yes, no) => { const p = spawn(cmd, { shell: true, cwd: base, env, stdio: ['ignore', 'ignore', 'pipe'] }); let t = ''; p.stderr.on('data', (d) => (t += d)); p.on('close', (code) => (code ? no(new Error(`"${cmd}" ended with ${code}: ${t.trim().split('\n').at(-1)}`)) : yes())); });
  try {
    if (c.build) { const f = resolve(base, c.build); if (!existsSync(f)) throw new Stop(`There is no ${c.build}. Build the app first`); phone.install(f); } phone.tidy();
    for (const scheme of schemes) {
      if (c.schemes?.length) phone.scheme(scheme); const dir = join(out, kind + (schemes.length > 1 && scheme === 'dark' ? '-dark' : '')); mkdirSync(dir, { recursive: true });
      for (const s of c.screens || []) try {
        phone.launch(c.app || '', s); if (s.run) await run(s.run); await nap(s.wait ?? 1500); const now = phone.shot(), to = join(dir, s.id + '.png'); n++; if (!now.length) throw new Error('the picture is empty');
        const a = existsSync(to) ? readPng(readFileSync(to)) : null, b = a && readPng(now); if (!(a && b && lookTheSame(a, b))) writeFileSync(to, now);
      } catch (e) { fail(`${scheme} ${s.id}`, e); }
    }
    for (let f of c.films || []) try {
      const dir = join(out, kind), there = ['.mp4', '.webm'].map((x) => join(dir, f.id + x)).find(existsSync); mkdirSync(dir, { recursive: true }); if (there && before.includes(f.id)) { copyFileSync(there, join(dir, f.id + '-before' + extname(there))); kept++; continue; } if (before.includes(f.id)) f = { ...f, id: f.id + '-before' }; if (there && !again.includes(f.id)) { kept++; continue; }
      if (c.schemes?.length) phone.scheme(schemes[0]!); phone.launch(c.app || '', f); await nap(f.wait ?? 1000); const raw = join(TMP, f.id + '.mp4'), stop = await phone.record(raw), seconds = f.seconds ?? (f.run ? 0 : 10);
      console.log(`filming ${f.id}${f.run ? '' : ` for ${seconds} seconds. Use the app now`}`); try { if (f.run) await run(f.run); await nap(seconds * 1000 || 800); } finally { await stop(); }
      if (!existsSync(raw) || !statSync(raw).size) throw new Error('nothing was recorded'); const all = readFileSync(raw), b = findChrome() ? await chrome() : null; let made: Awaited<ReturnType<typeof shrink>> = null; try { if (b) made = await shrink(b, all, 'video/mp4'); } catch { /* the large one is better than none */ } finally { await b?.close(); }
      const small = made && made.bytes.length < all.length ? made : { suffix: '.mp4', bytes: all }, to = there?.endsWith(small.suffix) ? there : join(dir, f.id + small.suffix); writeFileSync(to, small.bytes); films++; console.log(`film ${to}, ${(small.bytes.length / 1e6).toFixed(1)} MB (${(all.length / 1e6).toFixed(1)} MB as it was recorded)`);
    } catch (e) { fail('film ' + f.id, e); }
  } finally { back(); }
  console.log(`${phone.name}: ${n} pictures in ${out}${c.films?.length ? `, ${films} new films${kept ? `, ${kept} kept (--again ${c.films[0]!.id} films it again)` : ''}` : ''}${bad ? `, ${bad} failed` : ''}`); process.exitCode = bad ? 1 : 0;
});
