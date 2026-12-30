<script lang="ts">
  import Actions from './Actions.svelte';
  import { fine, fixes, isOld, reasons, said, sent, talked, topics } from './answers.svelte.ts';
  import Cell from './Cell.svelte';
  import Comment from './Comment.svelte';
  import Earlier from './Earlier.svelte';
  import { codeOf, fineNow, shape, type Item, type Section } from './model.ts';
  import News from './News.svelte';
  import Pictures from './Pictures.svelte';
  import Screen from './Screen.svelte';
  import { talking, view } from './view.svelte.ts';
  import Words from './Words.svelte';
  // all: also what is not shown yet, because the list grows while somebody scrolls
  let { s, list, all }: { s: Section; list: Item[]; all: Item[] } = $props();
  const cols = s.cols!, home = s.of || s, decided = s.id === 'from-reviews', texts = !!s.colLangs || home.items.some((i) => i.at); // a table of texts: they can be corrected, and on a phone their rows are short
  const wide = !texts && !decided && matchMedia('(max-width:860px)').matches && cols.length > 3, last = Math.max(0, cols.length - 1), saying = (i: Item) => talking.has(i.id) || !!said(i) || !!topics(i).length || !!reasons(i).length;
  // a heading with a picture begins a stretch of its own: the picture stands beside its texts, and stays in view while they are read
  // the heading belongs to all of them, also when its own row is folded away or not searched for
  const top = new Map<string, Item>(), parts = $derived.by(() => { const out: { h?: Item; rows: Item[] }[] = []; for (const i of list) { const h = top.get(i.id); if (out.length && out.at(-1)!.h === h) out.at(-1)!.rows.push(i); else out.push({ h, rows: [i] }); } return out; });
  // the picture with the frames is the newest one, not the state from before
  const framed = (i: Item) => i.pics?.findIndex((p) => p.src && (!p.tag || p.now)) ?? -1, beside = $derived(parts.some(({ h, rows }) => rows.some((i) => i.at) || (!wide && h?.pics?.some((p) => p.src && shape(p) < .8))));
  // the numbers count all texts of a picture, also while only some are shown
  const no = new Map<string, number>(); let n = 0, on = false, h: Item | undefined; for (const i of home.items) { if (i.head || i.pics) { n = 0; h = i; on = framed(i) >= 0; } if (h) top.set(i.id, h); if (on && i.at) no.set(i.id, ++n); }
  const onScreens = $derived(all.filter((i) => no.has(i.id)));
  const cell = (i: Item, c: unknown) => (no.has(i.id) ? String(c).replace(new RegExp(`^${no.get(i.id)}\\.\\s+`), '') : c);
  let fixing = $state(''), out = $state('');
</script>
{#snippet table(parts: { h?: Item; rows: Item[] }[], heads: boolean)}
  <table class={['rows', { short: texts, decided }]}><tbody>
    <tr class="names">{#each cols as c, n}<th scope="col">{c}</th>{#if decided && n === 1}<th scope="col">Why</th>{/if}{/each}<th aria-label="Your answer"></th></tr>
    {#each parts as { h, rows } (rows[0]!.id)}{#if heads && h}<tr class="headrow"><td colspan={cols.length + (decided ? 2 : 1)}>{h.head || ''}{#if h.pics}<Pictures i={h} list={h.pics} />{/if}</td></tr>{/if}{#each rows as i (i.id)}
      <tr class={{ isgood: fine(i), issaid: talked(i), here: view.here === i.id, out: out === i.id || saying(i) || fixing === i.id }} id="i-{i.id}" data-i={i.id}>
        {#each i.cells! as c, n}<td lang={s.colLangs?.[n]} data-col={n && cols.length > 2 && !texts ? cols[n] : null}>{#if !n && view.step?.id === i.id}<p class="stepped">{view.step.text}</p>{/if}<Cell {i} {n} {s} t={c} fixing={fixing === i.id} />{#if !n}{#if i.id !== codeOf(i)}<small class="code">{codeOf(i)}</small>{/if}<News {i} /><Earlier {i} />{/if}{#if n === last}{#if sent(i)}<p class="sent"><b>Sent.</b> {sent(i)}</p>{/if}{#if saying(i) || isOld(i)}<Comment {i} saying={saying(i)} bare />{/if}{/if}</td>{#if decided && n === 1}<td data-col="Why">{#if i.why}<Words t={i.why} of={i.id} />{:else}<span class="none-said">No reason was written down.</span>{/if}</td>{/if}{/each}
        <td>{#if i.yes}<p class="yes">✓ {fineNow(i)}</p>{/if}{#if texts}<button type="button" class="dots" aria-label="Correct it or comment" aria-expanded={out === i.id} onclick={() => (out = out === i.id ? '' : i.id)}>…</button>{/if}<Actions {i} saying={saying(i)} inRow>{#if texts}<button type="button" class="correct" aria-pressed={fixing === i.id} onclick={() => (fixing = fixing === i.id ? '' : i.id)}>{fixing === i.id ? 'Done' : fixes(i).length ? 'Correct again' : 'Correct it'}</button>{/if}</Actions></td>
      </tr>
    {/each}{/each}
  </tbody></table>
{/snippet}
{#if beside}
  {#each parts as part (part.rows[0]!.id)}
    {const h = $derived(part.h)}{const n = $derived(h ? framed(h) : -1)}{const p = $derived(h?.pics?.[n])}{const texts = $derived(part.rows.filter((x) => no.has(x.id)).map((x) => ({ i: x, no: no.get(x.id)! })))}{const others = $derived(part.rows.filter((x) => !no.has(x.id)))}
    {#if h && p && texts.length}
      <section class="onscreen" aria-label={h.head}>
        {#if h.head?.trim()}<h3>{h.head}</h3>{/if}
        <Screen {s} {h} {p} {n} {texts} all={onScreens} {saying} bare={cell} />
        {#if h.pics!.length > 1}<Pictures i={h} list={h.pics!} skip={n} />{/if}
        {#if others.length}{@render table([{ rows: others }], false)}{/if}
      </section>
    {:else}
      <section class={['beside', { bare: !h?.pics, flat: p && shape(p) > 1.1 && p.w! > 700 }]} aria-label={h?.head}>
        {#if h?.head?.trim()}<h3>{h.head}</h3>{/if}
        {#if h?.pics}<div class="shown"><Pictures i={h} list={h.pics} /></div>{/if}
        <div class={wide ? 'scroll' : ''}>{@render table([part], false)}</div>
      </section>
    {/if}
  {/each}
{:else}<div class={wide ? 'scroll' : ''}>{@render table(parts, true)}</div>{/if}
