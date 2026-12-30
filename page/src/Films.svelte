<script lang="ts">
  import Film from './Film.svelte';
  import type { Clip, Item } from './model.ts';
  import Together from './Together.svelte';
  let { i, list }: { i: Item; list: Clip[] } = $props();
  const names = $derived([...new Set(list.filter((v) => v.pair !== undefined).map((v) => v.pair!))]), pairs = $derived(names.map((name) => [name, list.filter((v) => v.pair === name)] as const)), both = (l: Clip[]) => l.filter((v) => v.src).length > 1, alone = $derived(list.filter((v) => v.pair === undefined));
</script>
{#each pairs as [name, l]}
  <section class="pair films" data-together aria-label={name || i.name}>
    {#if name}<h4>{name}</h4>{/if}
    <div>{#each l as v}<figure class={{ now: v.now }}><span class="tag">{v.tag || v.label}</span><Film {v} alt="{i.name}, {v.label}" bare={both(l)} /></figure>{/each}</div>
    {#if both(l)}<Together />{/if}
  </section>
{/each}
{#each alone as v}<figure><Film {v} alt={v.label || i.name} />{#if v.label}<figcaption>{v.label}</figcaption>{/if}</figure>{/each}
