<script lang="ts">
  import { pins, spot } from './answers.svelte.ts';
  import { closeUp, paired, shape, type Item, type Pic } from './model.ts';
  import Picture from './Picture.svelte';
  import Spotted from './Spotted.svelte';
  import { large, view } from './view.svelte.ts';
  // only: the numbers of the pictures to show here, when the others stand elsewhere
  // skip: the picture that stands there already. first: where these pictures stand among all pictures of the thing
  let { i, list, first = 0, named = true, skip = -1, only }: { i: Item; list: Pic[]; first?: number; named?: boolean; skip?: number; only?: Set<number> } = $props();
  const { pairs, rest } = $derived.by(() => { const { pairs, rest } = paired(list), on = ({ n }: { n: number }) => n !== skip && (!only || only.has(n)); return { pairs: pairs.map((l) => l.filter(on)).filter((l) => l.length), rest: rest.filter(on) }; }), real = $derived(rest.find(({ p }) => p.src)?.p), inTree = !!view.section?.trees;
  const upright = $derived(!!real && shape(real) < .8 && !(inTree && rest.length === 2));
  const two = $derived(rest.length === 2 && !upright && (inTree || i.section.layout === 'grid' || (!!real && shape(real) < 1.25)));
  // what the person points at now has its ring here too
  const mine = (p: Pic, n: number): [number, number, number | ''][] => { if (!p.w || !p.src) return []; const name = p.label || String(first + n + 1), at = spot(i); return [...pins(i).map((q, k) => ({ q, k })).filter(({ q }) => q.p === name).map(({ q, k }): [number, number, number] => [q.x, q.y, k + 1]), ...(at?.p === name ? [[at.x, at.y, ''] as [number, number, '']] : [])]; };
  const wide = (l: { p: Pic }[]) => l.every(({ p }) => !p.src || shape(p) > 1.1);
  const caption = (p: Pic) => (named ? p.label || '' : '') + (p.src ? '' : (p.label ? ': ' : '') + 'no picture'), tall = (l: { p: Pic }[]) => l.every(({ p }) => !p.src || shape(p) < .8);
</script>
{#snippet one(p: Pic, n: number, part?: { top: number; part: number } | null)}{const own = $derived(mine(p, n))}<button type="button" class={{ now: p.now }} aria-label="Show {i.name} large{p.label ? ', ' + p.label : ''}" onclick={() => large(i, first + n)}>{#if p.tag}<span class="tag">{p.tag}</span>{/if}{#if p.src && (part || p.pins || own.length)}<Spotted {p} alt={i.name + (p.label ? ', ' + p.label : '')} {...part} mine={own} />{:else}<Picture {p} alt={i.name + (p.label ? ', ' + p.label : '')} />{/if}{p.tag ? (p.src ? '' : 'No picture') : caption(p)}</button>{/snippet}
{#if pairs.length}
  <div class="pairs">
    {#each pairs as l}{const part = $derived(closeUp(l))}<section class={['pair', { tall: tall(l) && !part, alone: l.length === 1, wide: wide(l) }]} aria-label={l[0]!.p.pair || i.name}>{#if l[0]!.p.pair}<h4>{l[0]!.p.pair}</h4>{/if}<div>{#each l as { p, n }}{@render one(p, n, part)}{/each}</div>{#if part}<p class="part">The part you pointed at. Click a picture to see all of it.</p>{/if}</section>{/each}
  </div>
{/if}
{#if rest.length}
  <div class={['pics', { two, upright }]} style:--shape={real ? shape(real) : null}>
    {#each rest as { p, n }}{@render one(p, n)}{/each}
  </div>
{/if}
