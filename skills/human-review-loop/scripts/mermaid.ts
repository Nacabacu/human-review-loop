// Reads the flow charts (Mermaid) in a project's documents, so that each one becomes a map on the page: "flow": true with "file".
import { join } from 'node:path';
import { readText } from './common.ts';

export type Step = { id: string; name: string; text?: string; kind: 'start' | 'step' | 'choice' | 'end'; next: { to: string; label?: string }[] };
export type Chart = { id: string; name: string; intro: string; steps: Step[] };

const SHAPES: [string, string][] = [['([', '])'], ['[[', ']]'], ['[(', ')]'], ['((', '))'], ['{{', '}}'], ['[/', '/]'], ['[', ']'], ['(', ')'], ['{', '}'], ['>', ']']];
const NODE = /^\s*([\p{L}\p{N}_]+(?:-(?![-.])[\p{L}\p{N}_]+)*)/u;
const NAMED = /^\s*<?(?:--(?![->])|==(?![=>])|-\.(?![-.]))\s*(?:"([^"]*)"|([^">|]+?))\s*(?:--+|==+|\.+-)(?:>|[ox](?=\s))?/, PLAIN = /^\s*<?(?:--+|==+|-\.+-)(?:>|[ox](?=\s))?(?:\s*\|\s*"?([^|"]*)"?\s*\|)?/;
const lines = (t: string) => t.replace(/^`|`$/g, '').replace(/#quot;/g, '"').replace(/#amp;/g, '&').split(/<br\s*\/?>|\\n|\n/).map((x) => x.replace(/<\/?\w[^<>]*>/g, '').replace(/\*\*|`/g, '').trim()).filter(Boolean);
const plain = (t: string) => t.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*`]/g, '').trim();
/** "2. Pay from a link (the short way)" is the flow "Pay from a link", also when the numbers change. */
const title = (heading: string) => plain(heading).replace(/^\d+[.):]?\s+/, '').replace(/\s*\([^()]*\)\s*$/, '') || plain(heading);

/** A box has room for a few words. The rest is said when it is opened. */
function name(label: string): Pick<Step, 'name' | 'text'> {
  const [first = '', ...more] = lines(label); if (first.length <= 60) return { name: first.replace(/[,;:]$/, ''), ...(more.length ? { text: more.join(' ') } : {}) };
  const at = first.search(/(?<=.{12})( \(|[:;,.] )/), cut = at > 0 && at <= 60 ? first.slice(0, at) : first.slice(0, 58).replace(/\s+\S*$/, '') + ' …'; return { name: cut, text: [first, ...more].join(' ') };
}

function chart(body: string[]): Step[] {
  const label = new Map<string, string>(), choice = new Set<string>(), ways: [string, string, string][] = [], order: string[] = [], groups = new Map<string, string>();
  for (let s of body) {
    s = s.replace(/^\s*%%.*$/, '').replace(/;\s*$/, ''); const group = s.match(/^\s*subgraph\s+([\p{L}\p{N}_-]+)\s*(?:\[\s*"?([^"\]]*)"?\s*\])?/u); if (group) { groups.set(group[1]!, group[2] || group[1]!); continue; }
    if (!s.trim() || /^\s*(end|direction\s.*|(classDef|class|style|linkStyle|click|accTitle|accDescr)\b.*)$/.test(s)) continue;
    const nodes = (): string[] => {
      const all: string[] = []; for (;;) {
        const m = s.match(NODE); if (!m) return all; const id = m[1]!; s = s.slice(m[0].length); if (!order.includes(id)) order.push(id); all.push(id);
        const shape = SHAPES.find(([open]) => s.startsWith(open)); if (shape) { const q = s.slice(shape[0].length).match(/^\s*"([^"]*)"\s*/), end = s.indexOf(shape[1], shape[0].length + (q ? q[0].length : 0)); if (end > 0) { label.set(id, q ? q[1]! : s.slice(shape[0].length, end)); if (shape[0][0] === '{') choice.add(id); s = s.slice(end + shape[1].length); } }
        s = s.replace(/^:::[\w-]+/, ''); if (!/^\s*&/.test(s)) return all; s = s.replace(/^\s*&/, '');
      }
    };
    for (let from = nodes(); from.length;) { const m = s.match(NAMED) || s.match(PLAIN); if (!m) break; s = s.slice(m[0].length); const to = nodes(), say = lines(m[1] || m[2] || '').join(' '); for (const a of from) for (const b of to) ways.push([a, b, say]); from = to; }
  }
  const goals = new Set(ways.filter(([a, b]) => a !== b).map(([, b]) => b)), used = order.filter((k) => ways.some(([a, b]) => a === k || b === k));
  // on a map the first way out is the normal path: the one that goes on longest, not the one that ends here
  const far = new Map<string, number>(), on = new Set<string>(), depth = (k: string): number => { if (far.has(k)) return far.get(k)!; if (on.has(k)) return 0; on.add(k); const d = Math.max(0, ...ways.filter(([a]) => a === k).map(([, b]) => 1 + depth(b))); on.delete(k); far.set(k, d); return d; };
  return used.map((k): Step => {
    const next = ways.filter(([a]) => a === k).sort((x, y) => depth(y[1]) - depth(x[1])).map(([, to, say]) => ({ to, ...(say ? { label: say } : {}) }));
    return { id: k, ...name(label.get(k) || groups.get(k) || k), kind: !next.length ? 'end' : choice.has(k) && next.length > 1 ? 'choice' : goals.has(k) ? 'step' : 'start', next };
  });
}

/** Every flow chart of a document, under the heading it stands below. */
export function charts(text: string): Chart[] {
  const out: Chart[] = [], L = text.split('\n'), ids = new Map<string, number>(); let heading = '', said: string[] = [];
  for (let i = 0; i < L.length; i++) {
    const h = L[i]!.match(/^#{1,6}\s+(.+)/); if (h) { heading = h[1]!; said = []; continue; }
    if (!/^\s*```/.test(L[i]!)) { said.push(L[i]!); continue; }
    const from = i++; while (i < L.length && !/^\s*```/.test(L[i]!)) i++; const body = L.slice(from + 1, i).filter((x) => x.trim() && !/^\s*%%/.test(x));
    if (!/^\s*```\s*mermaid/.test(L[from]!) || !/^\s*(flowchart|graph)\b/.test(body[0] || '')) continue;
    const steps = chart(body.slice(1)); if (steps.length < 2) continue;
    const t = title(heading) || 'Flow', slug = t.toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, '-').replace(/^-+|-+$/g, '').replace(/\p{M}/gu, '').slice(0, 48).replace(/-+$/, '') || 'flow', n = (ids.get(slug) || 0) + 1; ids.set(slug, n);
    out.push({ id: slug + (n > 1 ? `-${n}` : ''), name: t + (n > 1 ? ` ${n}` : ''), intro: plain(said.join('\n').trim().split(/\n\s*\n/).find((x) => /^[\p{L}\p{N}"“*]/u.test(x) && !/^\*?\*?[^.]{0,40}:$/.test(x)) || '').replace(/\n/g, ' '), steps });
  }
  return out;
}

/** Documents that draw how a person goes through the product, not how its parts talk to each other. */
export const flowsIn = (root: string, docs: { file: string }[]): { file: string; charts: Chart[] }[] => docs.filter((d) => /flow|journey|\bux\b|user|onboarding|funnel|storyboard|app-?map|site-?map/i.test(d.file)).map((d) => ({ file: d.file, charts: charts(readText(join(root, d.file))) })).filter((d) => d.charts.length);
