<script lang="ts">
  import { shape, type Item, type Pic } from './model.ts';
  import Picture from './Picture.svelte';
  import { large, view } from './view.svelte.ts';
  // first: where these pictures stand among all pictures of the thing
  let { i, list, first = 0, named = true }: { i: Item; list: Pic[]; first?: number; named?: boolean } = $props();
  const real = $derived(list.find((p) => p.src)), inTree = !!view.section?.trees;
  const upright = $derived(!!real && shape(real) < .8 && !(inTree && list.length === 2));
  const two = $derived(list.length === 2 && !upright && (inTree || i.section.layout === 'grid' || (!!real && shape(real) < 1.25)));
  const caption = (p: Pic) => (named ? p.label || '' : '') + (p.src ? '' : (p.label ? ': ' : '') + 'no picture');
</script>
<div class={['pics', { two, upright }]} style:--shape={real ? shape(real) : null}>
  {#each list as p, n}<button type="button" aria-label="Show {i.name} large{p.label ? ', ' + p.label : ''}" onclick={() => large(i, first + n)}><Picture {p} alt={i.name + (p.label ? ', ' + p.label : '')} />{caption(p)}</button>{/each}
</div>
