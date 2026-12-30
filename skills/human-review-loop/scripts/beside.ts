// Puts every text under a picture of the screen where it stands: "seen" on a table. The list of what each picture shows comes from shots.ts, or from the project's own tests.
export type Screen = { pic: string; name?: string; words: string[]; /** Where each of the words stands, in percent of the picture: left, top, width, height. */ at?: number[][] };

const flat = (t: string) => t.normalize('NFC').replace(/<\/?[\w-]+[^<>]*>/g, '').replace(/[\s\u200b\u00a0]+/g, '');
/** The fixed pieces of a text: "{n} bills left" is seen where "bills left" is. A part in several forms ({n, plural, …}) is left open. */
function pieces(text: string): string[] {
  const out = ['']; let deep = 0; for (const c of text.replace(/%(\d+\$)?[@sdif]|\$\{[^}]*\}|\{\{[^}]*\}\}/g, '{}')) { if (c === '{') { if (!deep++) out.push(''); } else if (c === '}') deep = Math.max(0, deep - 1); else if (!deep) out[out.length - 1] += c; }
  return out.map(flat).filter((x) => /[\p{L}\p{N}]/u.test(x));
}
const inOrder = (all: string, l: string[]) => { let at = 0; for (const p of l) { const k = all.indexOf(p, at); if (k < 0) return false; at = k + p.length; } return true; };

/** Which lines of the picture show this text, or nothing. */
export function finds(screen: Screen): (text: string) => number[] | null {
  const lines = screen.words.map((w, n) => ({ t: flat(w), n })).filter((x) => x.t), rows = lines.map((x) => x.t), run = rows.join(''), one = (k: number) => (k < 0 ? null : [lines[k]!.n]);
  return (text) => {
    const l = pieces(text), size = l.join('').length; if (!size) return null;
    // a single short word is found everywhere inside others, so it must be a line of its own
    if (l.length === 1 && (size < 4 || (size < 16 && /^[\w.'’-]+$/.test(l[0]!) && !/\s/.test(text.trim())))) return one(rows.indexOf(l[0]!)) || (/[{%]/.test(text) && size > 3 ? one(rows.findIndex((r) => r.includes(l[0]!))) : null);
    if (size < 4) return one(rows.findIndex((r) => inOrder(r, l) && r.length < size + 12));
    const word = size < 10 && !/[\s{%$]/.test(text.trim());
    // Thai and Chinese have no spaces between words: a short one inside a long line is part of another word
    const k = one(rows.findIndex((r) => r === l.join(''))) || one(rows.findIndex((r) => inOrder(r, l) && (!word || r.length <= size * 2))); if (k || size <= 12 || !inOrder(run, l)) return k;
    // it goes on over several lines
    const from = run.indexOf(l[0]!); let to = from, done = 0; for (const p of l) to = run.indexOf(p, to) + p.length; return lines.filter((x) => { const a = done; done += x.t.length; return done > from && a < to; }).map((x) => x.n);
  };
}

/** The picture that shows most texts comes first, then the one that shows most of the rest. What no picture shows is left over. */
export function beside<T extends { cells?: unknown[] }>(rows: T[], screens: Screen[]): { groups: { screen: Screen; rows: T[] }[]; rest: T[]; at: Map<T, number[][]> } {
  const shows = screens.map((screen) => { const find = finds(screen), has = new Map<T, number[]>(); for (const r of rows) for (const c of r.cells || []) { const l = typeof c === 'string' ? find(c) : null; if (l) { has.set(r, l); break; } } return { screen, has }; }), groups: { screen: Screen; rows: T[] }[] = [], at = new Map<T, number[][]>(); let rest = rows;
  for (;;) {
    let best: (typeof shows)[number] | null = null, most = 0; for (const s of shows) { let n = 0; for (const r of rest) if (s.has.has(r)) n++; if (n > most) { most = n; best = s; } }
    if (!best) return { groups, rest, at }; const { screen, has } = best, mine = rest.filter((r) => has.has(r)); groups.push({ screen, rows: mine }); for (const r of mine) at.set(r, has.get(r)!.flatMap((n) => (screen.at?.[n] ? [screen.at[n]!] : []))); rest = rest.filter((r) => !has.has(r));
  }
}
