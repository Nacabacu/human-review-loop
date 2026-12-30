// A new picture that looks the same leaves the old file alone. node tests/shots.test.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ok, run, test } from './lib.ts';

const take = (d: string, color: string, text = 'Hello') => { writeFileSync(join(d, 'p.html'), `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><body style="background:${color}"><h1>${text}</h1>`); writeFileSync(join(d, 's.json'), JSON.stringify({ sizes: { small: [300, 200] }, pages: [{ id: 'p', url: 'p.html', wait: 0 }] })); run('shots.ts', join(d, 's.json')); return readFileSync(join(d, 'shots/small/p.png')); };
await test(async (d) => {
  const a = take(d, 'rgb(200, 210, 220)'); ok('a difference nobody sees keeps the file', take(d, 'rgb(201, 210, 219)').equals(a));
  ok('other words are a new picture', !take(d, 'rgb(200, 210, 220)', 'Hallo').equals(a)); const b = take(d, 'rgb(200, 210, 220)'); ok('and so is the way back', b.length > 0 && take(d, 'rgb(120, 210, 220)').equals(b) === false);
});
