<script lang="ts">
  import Actions from './Actions.svelte';
  import { fine, isOld, reasons, said, sent, talked, topics } from './answers.svelte.ts';
  import Comment from './Comment.svelte';
  import Earlier from './Earlier.svelte';
  import { codeOf, shape, type Item, type Section } from './model.ts';
  import Marked from './Marked.svelte';
  import News from './News.svelte';
  import Pictures from './Pictures.svelte';
  import { talking, view } from './view.svelte.ts';
  import Words from './Words.svelte';
  let { s, list }: { s: Section; list: Item[] } = $props();
  const cols = s.cols!, wide = matchMedia('(max-width:860px)').matches && cols.length > 3, last = Math.max(0, cols.length - 1), saying = (i: Item) => talking.has(i.id) || !!said(i) || !!topics(i).length || !!reasons(i).length;
  // a heading with a picture begins a stretch of its own: the picture stands beside its texts, and stays in view while they are read
  // the heading belongs to all of them, also when its own row is folded away or not searched for
  const top = new Map<string, Item>(), parts = $derived.by(() => { const out: { h?: Item; rows: Item[] }[] = []; for (const i of list) { const h = top.get(i.id); if (out.length && out.at(-1)!.h === h) out.at(-1)!.rows.push(i); else out.push({ h, rows: [i] }); } return out; });
  // the picture with the frames is the newest one, not the state from before
  const framed = (i: Item) => i.pics?.findIndex((p) => p.src && (!p.tag || p.now)) ?? -1, beside = $derived(parts.some(({ h, rows }) => rows.some((i) => i.at) || (!wide && h?.pics?.some((p) => p.src && shape(p) < .8))));
  // the numbers count all texts of a picture, also while only some are shown
  const no = new Map<string, number>(); let n = 0, on = false, h: Item | undefined; for (const i of s.items) { if (i.head || i.pics) { n = 0; h = i; on = framed(i) >= 0; } if (h) top.set(i.id, h); if (on && i.at) no.set(i.id, ++n); }
  let lit = $state(''); const light = (id: string) => { if (no.has(id)) lit = id; };
  const show = (id: string) => { light(id); const r = document.getElementById('i-' + id); r?.scrollIntoView({ block: 'nearest' }); r?.querySelector<HTMLElement>('.no')?.focus({ preventScroll: true }); };
  const cell = (i: Item, c: unknown) => (no.has(i.id) ? String(c).replace(new RegExp(`^${no.get(i.id)}\\.\\s+`), '') : c);
</script>
{#snippet table(parts: { h?: Item; rows: Item[] }[], heads: boolean)}
  <table class="rows"><tbody>
    <tr class="names">{#each cols as c}<th scope="col">{c}</th>{/each}<th aria-label="Your answer"></th></tr>
    {#each parts as { h, rows } (rows[0]!.id)}{#if heads && h}<tr class="headrow"><td colspan={cols.length + 1}>{h.head || ''}{#if h.pics}<Pictures i={h} list={h.pics} />{/if}</td></tr>{/if}{#each rows as i (i.id)}
      <tr class={{ isgood: fine(i), issaid: talked(i), here: view.here === i.id, lit: lit === i.id }} onpointerenter={() => light(i.id)} onfocusin={() => light(i.id)} id="i-{i.id}" data-i={i.id}>
        {#each i.cells! as c, n}<td lang={s.colLangs?.[n]} data-col={n && cols.length > 2 ? cols[n] : null}>{#if !n && no.has(i.id)}<button type="button" class="no" aria-label="Text {no.get(i.id)}: show it on the picture" onclick={(e) => { light(i.id); if (matchMedia('(max-width:860px)').matches) return; e.currentTarget.closest('.beside')?.querySelector('.marked')?.scrollIntoView({ block: 'nearest' }); }}>{no.get(i.id)}</button>{/if}<Words t={n ? c : cell(i, c)} of={i.id} />{#if !n}{#if i.id !== codeOf(i)}<small class="code">{codeOf(i)}</small>{/if}<News {i} /><Earlier {i} />{/if}{#if n === last}{#if sent(i)}<p class="sent"><b>Sent.</b> {sent(i)}</p>{/if}{#if saying(i) || isOld(i)}<Comment {i} saying={saying(i)} inRow />{/if}{/if}</td>{/each}
        <td><Actions {i} saying={saying(i)} inRow /></td>
      </tr>
    {/each}{/each}
  </tbody></table>
{/snippet}
{#if beside}
  {#each parts as part (part.rows[0]!.id)}
    {const h = part.h}{const n = h ? framed(h) : -1}{const p = h?.pics?.[n]}{const texts = part.rows.filter((x) => no.has(x.id)).map((x) => ({ i: x, no: no.get(x.id)! }))}
    <section class={['beside', { bare: !h?.pics, flat: p && shape(p) > 1.1 && p.w! > 700, frames: p && texts.length }]} aria-label={h?.head}>
      {#if h?.head?.trim()}<h3>{h.head}</h3>{/if}
      {#if h?.pics}<div class="shown">{#if p && texts.length}<Marked i={h} {p} {n} {texts} {lit} {light} {show} />{/if}{#if !(p && texts.length && h.pics.length === 1)}<Pictures i={h} list={h.pics} skip={p && texts.length ? n : -1} />{/if}</div>{/if}
      <div class={wide ? 'scroll' : ''}>{@render table([part], false)}</div>
    </section>
  {/each}
{:else}<div class={wide ? 'scroll' : ''}>{@render table(parts, true)}</div>{/if}
