// Films: of a web page, and what phone.ts tells a phone to do. The phone is a stand-in, so no simulator is needed. node tests/film.test.ts
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chrome } from '../skills/human-review-loop/scripts/chrome.ts';
import { lookTheSame, readPng } from '../skills/human-review-loop/scripts/png.ts';
import { ok, run, script, test } from './lib.ts';
import { png } from './project.ts';

const b = await chrome();
const watch = (file: string, at: number[]) => b.js<{ long: number; w: number; h: number; colors: string[] }>(`(async () => { const v = document.createElement('video'); v.muted = true; v.src = 'data:video/${file.endsWith('mp4') ? 'mp4' : 'webm'};base64,${readFileSync(file).toString('base64')}'; await new Promise((y, n) => { v.onloadeddata = y; v.onerror = () => n(new Error('it is no film')); });
  if (v.duration === Infinity) { v.currentTime = 1e6; await new Promise((y) => (v.ondurationchange = y)); } const c = document.createElement('canvas').getContext('2d'), colors = []; for (const t of ${JSON.stringify(at)}) { v.currentTime = t * v.duration; await new Promise((y) => (v.onseeked = y)); c.drawImage(v, 0, 0, 1, 1); colors.push([...c.getImageData(0, 0, 1, 1).data].slice(0, 3).map((x) => (x > 128 ? 1 : 0)).join('')); } return { long: v.duration, w: v.videoWidth, h: v.videoHeight, colors }; })()`);

await test(async (d) => {
  writeFileSync(join(d, 'p.html'), `<meta name="viewport" content="width=device-width"><body style="margin:0;background:#00f"><input id="t" style="margin-top:300px"><button onclick="document.body.style.background='#f00'">Pay now</button><script>onkeydown = (e) => { if (e.key === 'ArrowRight') document.body.style.background = '#0f0'; }</script>`);
  const config = (steps: object[]) => writeFileSync(join(d, 's.json'), JSON.stringify({ sizes: { phone: [390, 700] }, films: [{ id: 'pay', url: 'p.html', size: 'phone', steps }] }));
  config([{ tap: '#t' }, { type: 'hello' }, { tap: 'Pay now' }, { wait: 700 }, { key: 'ArrowRight', hold: 200 }, { wait: 700 }]); const out = run('shots.ts', join(d, 's.json')), file = ['.mp4', '.webm'].map((s) => join(d, 'shots/phone/pay' + s)).find(existsSync)!;
  ok('a film of a web page', file, out); const f = await watch(file, Array.from({ length: 25 }, (_, n) => .01 + n * .04)); ok('it shows what happened, in order', f.colors.filter((c, n) => c !== f.colors[n - 1]).join() === '001,100,010', f.colors); ok('it has the shape of the phone', Math.abs(f.w / f.h - 390 / 700) < .02, [f.w, f.h]); ok('and its own length', f.long > 2.5 && f.long < 9, f.long); ok('it is small', statSync(file).size < 1.5e6, statSync(file).size);
  const was = readFileSync(file); ok('a film is kept', /1 kept/.test(run('shots.ts', join(d, 's.json'))) && readFileSync(file).equals(was)); run('shots.ts', join(d, 's.json'), '--again', 'pay'); ok('until it is asked for again', !readFileSync(file).equals(was));
  config([{ tap: 'No such button' }]); const bad = spawnSync('node', [script('shots.ts'), join(d, 's.json'), '--again', 'pay'], { encoding: 'utf8' }); ok('a step that fails is named', bad.status === 1 && /step 1: there is nothing to tap called No such button/.test(bad.stdout), bad.stdout);

  // the stand-in writes down what it was told, and gives back a picture or the film from above
  mkdirSync(join(d, 'bin')); const film = file.endsWith('mp4') ? file : ''; writeFileSync(join(d, 'a.png'), png([200, 200, 200], { w: 60, h: 120 })); writeFileSync(join(d, 'b.png'), png([201, 200, 199], { w: 60, h: 120 }));
  const stand = (name: string, body: string) => { writeFileSync(join(d, 'bin', name), `#!/bin/sh\necho "$*" >> "${d}/told"\n${body}\n`); chmodSync(join(d, 'bin', name), 0o755); };
  stand('adb', `case "$*" in devices*) printf 'List\\nemulator-5554 device model:Pixel_9\\nR5CT123 device model:My_own_phone\\n';; *sysui_demo_allowed) echo null;; *"uimode night") echo "Night mode: no";; *resolve-activity*) printf 'x\\ncom.ex/.Main\\n';; *screencap*) cat "$PIC";; *"shell screenrecord"*) trap 'exit 0' INT TERM; sleep 2;; *pull*) cp "${film}" "$5";; esac`);
  writeFileSync(join(d, 'phone.json'), JSON.stringify({ platform: 'android', app: 'com.ex', schemes: ['light', 'dark'], screens: [{ id: 'home', wait: 0 }, { id: 'cart', open: "soup://cart?a=1&b='2'", wait: 0 }], films: [{ id: 'pay', wait: 0, run: `echo "run for $DEVICE" >> "${d}/told"` }] }));
  const phone = (pic: string, ...more: string[]) => { const r = spawnSync('node', [script('phone.ts'), join(d, 'phone.json'), ...more], { encoding: 'utf8', env: { ...process.env, ADB: join(d, 'bin/adb'), PIC: join(d, pic) } }); return { code: r.status, out: r.stdout + r.stderr }; };
  let r = phone('a.png'); const told = readFileSync(join(d, 'told'), 'utf8'); ok('Android: four pictures and a film', r.code === 0 && /Pixel 9: 4 pictures.*1 new films/.test(r.out) && existsSync(join(d, 'shots/android-dark/cart.png')) && (existsSync(join(d, 'shots/android/pay.mp4')) || !film), r.out);
  ok('on the emulator, and not on the real phone', !/R5CT123 (shell|exec)/.test(told) && /run for emulator-5554/.test(told)); ok('a link into the app is quoted', told.includes(`-d 'soup://cart?a=1&b='\\''2'\\''' com.ex`), told); ok('everything is put back', /demo -e command exit/.test(told) && /settings delete global sysui_demo_allowed/.test(told) && /uimode night no\n.*force-stop com\.ex\n$/s.test(told), told.slice(-400));
  const first = readFileSync(join(d, 'shots/android/home.png')); r = phone('b.png'); ok('a picture that looks the same is kept', readFileSync(join(d, 'shots/android/home.png')).equals(first) && lookTheSame(readPng(first)!, readPng(readFileSync(join(d, 'b.png')))!) && /1 kept/.test(r.out), r.out);
  if (process.platform === 'darwin') {
    stand('xcrun', `case "$*" in *"list devices"*) echo '{"devices":{"com.apple.CoreSimulator.SimRuntime.iOS-27-3":[{"udid":"AAA","name":"One","state":"Booted"},{"udid":"BBB","name":"Two","state":"Booted"},{"udid":"CCC","name":"Three","state":"Shutdown"}]}}';; *appearance) echo dark;; *screenshot*) cp "${d}/a.png" "$6";; esac`);
    const ios = (more: object) => { writeFileSync(join(d, 'told'), ''); writeFileSync(join(d, 'phone.json'), JSON.stringify({ platform: 'ios', app: 'com.ex', schemes: ['light'], screens: [{ id: 'home', wait: 0, args: ['-screen', 'x'] }], ...more })); const x = spawnSync('node', [script('phone.ts'), join(d, 'phone.json')], { encoding: 'utf8', env: { ...process.env, PATH: join(d, 'bin') + ':' + process.env.PATH } }); return { code: x.status, out: x.stdout + x.stderr, told: readFileSync(join(d, 'told'), 'utf8') }; };
    let i = ios({}); ok('iOS: with two simulators running it asks which', i.code === 1 && /More than one iOS Simulator is running: One \(AAA\), Two \(BBB\)/.test(i.out), i.out); i = ios({ device: 'Three' }); ok('one that it starts is shut down again', i.code === 0 && /boot CCC/.test(i.told) && /launch --terminate-running-process CCC com\.ex -screen x/.test(i.told) && /status_bar CCC clear\n.*appearance dark\n.*shutdown CCC\n$/s.test(i.told) && !/AAA|BBB/.test(i.told), i.out + i.told);
  }
  ok('no errors', !b.errors.length, b.errors);
}, () => b.close());
