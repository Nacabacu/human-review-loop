// Makes small films in Chrome: from the pictures it sent while a page was used, or from a recording of a phone.
import type { Browser } from './chrome.ts';

const RECORD = `const kinds = ['video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'], kind = kinds.find((k) => MediaRecorder.isTypeSupported(k)), nap = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)));
  const even = (n) => Math.max(2, Math.round(n / 2) * 2), size = (w, h, side) => { const s = Math.min(1, side / Math.max(w, h)); return [even(w * s), even(h * s)]; };
  const open = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { alpha: false }); x.imageSmoothingQuality = 'high'; x.fillRect(0, 0, w, h);
    const parts = [], r = new MediaRecorder(c.captureStream(30), { mimeType: kind, videoBitsPerSecond: Math.min(2500000, Math.max(500000, w * h * 3)) }); r.ondataavailable = (e) => parts.push(e.data);
    return { x, start: () => r.start(), end: async () => { const done = new Promise((y) => (r.onstop = y)); r.stop(); await done; const f = new FileReader(); await new Promise((y) => { f.onload = y; f.readAsDataURL(new Blob(parts)); }); return { kind, data: f.result.split(',')[1] }; } }; };`;
type Made = { kind: string; data: string };
const file = ({ kind, data }: Made) => ({ suffix: kind.startsWith('video/mp4') ? '.mp4' : '.webm', bytes: Buffer.from(data, 'base64') });

export type Frame = { at: number; data: string }; // seconds, and a JPEG in base64
/** Plays the pictures once more at their own times, and records that. It takes as long as the film is. */
export async function fromFrames(b: Browser, frames: Frame[], end: number, side = 1000): Promise<{ suffix: string; bytes: Buffer }> {
  await b.go('data:text/html,'); await b.js(`window.F = []; 0`); for (const f of frames) await b.js(`F.push(${JSON.stringify([f.at - frames[0]!.at, f.data])}), 0`);
  return file(await b.js<Made>(`(async () => { ${RECORD}
    const pics = await Promise.all(F.map(async ([at, d]) => [at, await createImageBitmap(await (await fetch('data:image/jpeg;base64,' + d)).blob())])), [w, h] = size(pics[0][1].width, pics[0][1].height, ${side}), r = open(w, h), draw = (p) => r.x.drawImage(p, 0, 0, w, h);
    draw(pics[0][1]); r.start(); const t = performance.now(); for (const [at, p] of pics) { await nap(at * 1000 - (performance.now() - t)); draw(p); }
    const last = pics.at(-1)[1], stop = ${end - frames[0]!.at} * 1000; while (performance.now() - t < stop) { draw(last); await nap(100); } return r.end(); })()`));
}
/** A recording of a phone is ten times as large as the review page needs. Null when this browser can't read it. */
export async function shrink(b: Browser, film: Buffer, kind: string, side = 1000): Promise<{ suffix: string; bytes: Buffer } | null> {
  await b.go('data:text/html,'); const made = await b.js<Made | null>(`(async () => { ${RECORD}
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.src = URL.createObjectURL(await (await fetch(${JSON.stringify(`data:${kind};base64,${film.toString('base64')}`)})).blob());
    if (!(await new Promise((y) => { v.oncanplaythrough = () => y(1); v.onerror = () => y(0); }))) return null;
    const [w, h] = size(v.videoWidth, v.videoHeight, ${side}), r = open(w, h); r.start(); const done = new Promise((y) => { v.onended = y; v.onerror = y; }); let on = true; const draw = () => { if (!on) return; r.x.drawImage(v, 0, 0, w, h); requestAnimationFrame(draw); }; await v.play(); draw(); await done; on = false; return r.end(); })()`);
  return made && file(made);
}
