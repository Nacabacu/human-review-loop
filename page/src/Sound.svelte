<script lang="ts">
  import { media, type Clip, type Item } from './model.ts';
  import { view } from './view.svelte.ts';
  // n: the place in the sounds of the thing
  let { i, s, n, name = s.label || 'Play' }: { i: Item; s: Clip; n: number; name?: string } = $props();
  const key = $derived(i.id + '|' + n);
</script>
<button type="button" class={['play', { on: view.song === key }]} onclick={() => (view.song = view.song === key ? null : key)}>{name}</button>
{#if view.song === key}<!-- svelte-ignore a11y_autoplay --><audio src={media[s.src!]} loop={!!s.loop} autoplay onended={() => (view.song = null)}></audio>{/if}
