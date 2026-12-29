// A new picture that looks the same leaves the old file alone. node tests/shots.mjs
import { execFileSync } from 'node:child_process'; import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const d = mkdtempSync(join(tmpdir(), 'hr-')), tool = new URL('../skills/human-review-loop/scripts/shots.mjs', import.meta.url).pathname; let bad = 0; const ok = (t, g) => { if (!g) bad++; console.log(g ? 'ok  ' : 'FAIL', t); };
const take = (color, text = 'Hello') => { writeFileSync(join(d, 'p.html'), `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><body style="background:${color}"><h1>${text}</h1>`); writeFileSync(join(d, 's.json'), JSON.stringify({ sizes: { small: [300, 200] }, pages: [{ id: 'p', url: 'p.html', wait: 0 }] })); execFileSync('node', [tool, join(d, 's.json')]); return readFileSync(join(d, 'shots/small/p.png')); };
try {
  const a = take('rgb(200, 210, 220)'); ok('a difference nobody sees keeps the file', take('rgb(201, 210, 219)').equals(a));
  ok('other words are a new picture', !take('rgb(200, 210, 220)', 'Hallo').equals(a)); const b = take('rgb(200, 210, 220)'); ok('and so is the way back', b.length > 0 && take('rgb(120, 210, 220)').equals(b) === false);
} catch (e) { bad++; console.log('FAIL', e.message); } finally { rmSync(d, { recursive: true, force: true }); }
process.exit(bad ? 1 : 0);
