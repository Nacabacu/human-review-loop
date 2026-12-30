// Drives an installed Chrome, Chromium or Edge without a window and without sound. Needs Node 22.18 or newer, no packages.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export type Message = { id?: number; method?: string; params?: any; result?: any; error?: { message: string } };
export type Browser = Awaited<ReturnType<typeof chrome>>;
export const nap = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
export const address = (u: string): string => (/^(https?|file|data):/.test(u) ? u : pathToFileURL(u).href);
const places = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'];

// the browser that Playwright brings along, for machines without Chrome
function playwright(): string | undefined {
  const root = [process.env.PLAYWRIGHT_BROWSERS_PATH, join(homedir(), 'Library/Caches/ms-playwright'), join(homedir(), '.cache/ms-playwright'), join(homedir(), 'AppData/Local/ms-playwright')].find((p) => p && existsSync(p)); if (!root) return undefined;
  for (const v of readdirSync(root).filter((n) => /^chromium-\d+$/.test(n)).sort().reverse()) for (const d of readdirSync(join(root, v))) for (const f of ['chrome', 'chrome.exe', 'Chromium.app/Contents/MacOS/Chromium', 'Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing']) if (existsSync(join(root, v, d, f))) return join(root, v, d, f);
  return undefined;
}
export const findChrome = (): string | undefined => places.find((p) => p && existsSync(p)) || playwright();

export async function chrome() {
  const bin = findChrome(); if (!bin) throw new Error('No Chrome found. Set CHROME=/path/to/chrome');
  if (typeof WebSocket === 'undefined') throw new Error('This needs Node 22 or newer');
  const dir = mkdtempSync(join(tmpdir(), 'human-review-'));
  const child = spawn(bin, ['--headless=new', ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []), '--mute-audio', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking', '--disable-component-update', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required', '--remote-debugging-port=0', '--user-data-dir=' + dir, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  // it must not stay behind when the program fails or is stopped
  const end = () => { child.kill(); }; process.once('exit', end); for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) if (!process.listenerCount(s)) process.once(s, () => process.exit(1));
  const root = await new Promise<string>((yes, no) => { let t = ''; const late = setTimeout(() => no(new Error('Chrome did not start within a minute')), 60000); child.stderr!.on('data', (d) => { const m = (t += d).match(/ws:\/\/\S+/); if (m) { clearTimeout(late); yes(m[0]); } }); child.on('exit', () => no(new Error('Chrome stopped: ' + t.slice(-300)))); });
  const tab = ((await (await fetch('http://' + new URL(root).host + '/json')).json()) as { type: string; webSocketDebuggerUrl: string }[]).find((t) => t.type === 'page')!;
  const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  let n = 0; const wait = new Map<number, [(x: any) => void, (e: Error) => void]>(), errors: string[] = [], heard: ((m: Message) => void)[] = [];
  ws.onmessage = (e) => {
    const m: Message = JSON.parse(e.data as string);
    if (m.id) { const [yes, no] = wait.get(m.id)!; wait.delete(m.id); m.error ? no(new Error(m.error.message)) : yes(m.result); return; }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    for (const h of heard) h(m);
  };
  const send = (method: string, params: object = {}): Promise<any> => new Promise((yes, no) => { wait.set(++n, [yes, no]); ws.send(JSON.stringify({ id: n, method, params })); });
  await Promise.all(['Page', 'Runtime', 'Network'].map((d) => send(d + '.enable')));
  const js = async <T = any>(expression: string): Promise<T> => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  return {
    send, js, errors, heard,
    size: (width: number, height: number, { mobile = false, scale = 1, dark }: { mobile?: boolean; scale?: number; dark?: boolean } = {}) => Promise.all([
      send('Emulation.setDeviceMetricsOverride', { width, height, mobile, deviceScaleFactor: scale }), send('Emulation.setTouchEmulationEnabled', { enabled: mobile }),
      send('Emulation.setEmulatedMedia', { features: dark == null ? [] : [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] })]),
    async go(url: string, ms = 20000) {
      url = address(url); let status = 200, frame = '', loaded = () => {}; const done = new Promise<void>((r) => (loaded = r));
      const h = (m: Message) => { if (m.method === 'Network.responseReceived' && m.params.type === 'Document' && m.params.frameId === frame) status = m.params.response.status; if (m.method === 'Page.loadEventFired') loaded(); };
      heard.push(h); frame = (await send('Page.getFrameTree')).frameTree.frame.id; const r = await send('Page.navigate', { url });
      if (r.errorText) { heard.splice(heard.indexOf(h), 1); throw new Error(r.errorText + ' ' + url); }
      if (r.loaderId) await Promise.race([done, nap(ms)]); heard.splice(heard.indexOf(h), 1);
      if (status >= 400) throw new Error('status ' + status + ' ' + url);
    },
    shot: async (full = false): Promise<Buffer> => { const p: Record<string, unknown> = { format: 'png' }; if (full) { const { cssContentSize: c } = await send('Page.getLayoutMetrics'); Object.assign(p, { captureBeyondViewport: true, clip: { x: 0, y: 0, width: c.width, height: Math.min(c.height, 12000), scale: 1 } }); } return Buffer.from((await send('Page.captureScreenshot', p)).data, 'base64'); },
    async close() {
      process.off('exit', end); ws.close(); child.stderr!.destroy(); // Chrome may have started its updater, which keeps this pipe open and us from ending
      const gone = new Promise((r) => child.on('exit', r)); child.kill(); await Promise.race([gone, nap(3000)]); try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* the system clears it later */ }
    },
  };
}
