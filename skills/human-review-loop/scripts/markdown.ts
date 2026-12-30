// The small part of Markdown that documents use.
import { escape, sha } from './common.ts';

function inline(text: string): string {
  return escape(text)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/(?<![\p{L}\p{N}_*])\*([^*\s][^*]*)\*(?![\p{L}\p{N}_*])/gu, '<i>$1</i>');
}

const LIST = /^\s*([-*]|\d+\.) /, BLOCK = /^(#{1,6} |\s*([-*]|\d+\.) |\||```)/;

export function markdown(source: string): string {
  const out: string[] = [], L = source.split('\n');
  for (let i = 0; i < L.length;) {
    const x = L[i]!; let j = i;
    if (x.startsWith('```')) {
      j++; while (j < L.length && !L[j]!.startsWith('```')) j++;
      const code = '<pre>' + escape(L.slice(i + 1, j).join('\n')) + '</pre>'; out.push(/^```\s*mermaid/.test(x) ? `<details><summary>A drawing, as text</summary>${code}</details>` : code); i = j + 1;
    } else if (x.startsWith('    ') && x.trim() && !LIST.test(x)) {
      while (j < L.length && (L[j]!.startsWith('    ') || !L[j]!.trim())) j++;
      out.push('<pre>' + escape(L.slice(i, j).map((y) => y.slice(4)).join('\n').trimEnd()) + '</pre>'); i = j;
    } else if (x.startsWith('|')) {
      while (j < L.length && L[j]!.startsWith('|')) j++;
      const rows = L.slice(i, j).map((y) => y.trim().replace(/^\|+|\|+$/g, '').split(/(?<!\\)\|/).map((c) => inline(c.trim())));
      const row = (r: string[], tag: string) => '<tr>' + r.map((c) => `<${tag}>${c}</${tag}>`).join('') + '</tr>';
      const head = rows.length > 1 && rows[1]!.every((c) => /^:?-+:?$/.test(c));
      const body = head ? (rows[0]!.some(Boolean) ? row(rows[0]!, 'th') : '') + rows.slice(2).map((r) => row(r, 'td')).join('') : rows.map((r) => row(r, 'td')).join('');
      out.push('<div class="scroll"><table>' + body + '</table></div>'); i = j;
    } else if (/^#{1,6} (.+)/.test(x)) {
      out.push(`<h4>${inline(x.replace(/^#{1,6} /, ''))}</h4>`); i++;
    } else if (LIST.test(x)) {
      const tag = /^\s*\d/.test(x) ? 'ol' : 'ul', items: string[] = [];
      for (; i < L.length && L[i]!.trim() && !/^(#{1,6} |\||```)/.test(L[i]!); i++) {
        const m = L[i]!.match(/^\s*(?:[-*]|\d+\.) (.*)/); if (m) items.push(m[1]!); else items[items.length - 1] += ' ' + L[i]!.trim();
      }
      out.push(`<${tag}>` + items.map((y) => `<li>${inline(y)}</li>`).join('') + `</${tag}>`);
    } else if (x.trim()) {
      j++; while (j < L.length && L[j]!.trim() && !BLOCK.test(L[j]!)) j++;
      out.push('<p>' + inline(L.slice(i, j).join(' ')) + '</p>'); i = j;
    } else i++;
  }
  return out.join('');
}

/** A document becomes one item for each "## " heading, so that every chapter can have a comment. */
export function chapters(prefix: string, text: string): { id: string; name: string; md: string; auto: number }[] {
  const bits: [string, string[]][] = [['Beginning', []]], seen = new Map<string, number>(); let fenced = false;
  for (const line of (text + '\n').replace(/^\s*# .*\n/, '').split('\n')) {
    if (line.startsWith('```')) fenced = !fenced;
    if (line.startsWith('## ') && !fenced) bits.push([line.slice(3).replace(/[`*]/g, '').trim(), []]); else bits.at(-1)![1].push(line);
  }
  return bits.filter(([, lines]) => lines.join('\n').trim()).map(([name, lines]) => {
    const n = (seen.get(name) || 0) + 1; seen.set(name, n);
    return { id: `${prefix}-${sha(name + (n > 1 ? '#' + n : ''), 5)}`, name, md: lines.join('\n'), auto: 1 };
  });
}
