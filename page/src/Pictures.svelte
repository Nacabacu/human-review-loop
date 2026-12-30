<script lang="ts">
  import { paired, shape, type Item, type Pic } from './model.ts';
  import Picture from './Picture.svelte';
  import { large, view } from './view.svelte.ts';
  // skip: the picture that stands there already. first: where these pictures stand among all pictures of the thing
  let { i, list, first = 0, named = true, skip = -1 }: { i: Item; list: Pic[]; first?: number; named?: boolean; skip?: number } = $props();
  const { pairs, rest } = $derived.by(() => { const { pairs, rest } = paired(list), on = ({ n }: { n: number }) => n !== skip; return { pairs: pairs.map((l) => l.filter(on)).filter((l) => l.length), rest: rest.filter(on) }; }), real = $derived(rest.find(({ p }) => p.src)?.p), inTree = !!view.section?.trees;
  const upright = $derived(!!real && shape(real) < .8 && !(inTree && rest.length === 2));
  const two = $derived(rest.length === 2 && !upright && (inTree || i.section.layout === 'grid' || (!!real && shape(real) < 1.25)));
  const caption = (p: Pic) => (named ? p.label || '' : '') + (p.src ? '' : (p.label ? ': ' : '') + 'no picture'), tall = (l: { p: Pic }[]) => l.every(({ p }) => !p.src || shape(p) < .8);
</script>
{#snippet one(p: Pic, n: number)}<button type="button" class={{ now: p.now }} aria-label="Show {i.name} large{p.label ? ', ' + p.label : ''}" onclick={() => large(i, first + n)}>{#if p.tag}<span class="tag">{p.tag}</span>{/if}<Picture {p} alt={i.name + (p.label ? ', ' + p.label : '')} />{p.tag ? (p.src ? '' : 'No picture') : caption(p)}</button>{/snippet}
{#if pairs.length}
  <div class="pairs">
    {#each pairs as l}<section class={['pair', { tall: tall(l), alone: l.length === 1 }]} aria-label={l[0]!.p.pair || i.name}>{#if l[0]!.p.pair}<h4>{l[0]!.p.pair}</h4>{/if}<div>{#each l as { p, n }}{@render one(p, n)}{/each}</div></section>{/each}
  </div>
{/if}
{#if rest.length}
  <div class={['pics', { two, upright }]} style:--shape={real ? shape(real) : null}>
    {#each rest as { p, n }}{@render one(p, n)}{/each}
  </div>
{/if}
