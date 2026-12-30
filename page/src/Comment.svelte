<script lang="ts">
  import { flushSync } from 'svelte';
  import Again from './Again.svelte';
  import { forget, isOld, set, topics } from './answers.svelte.ts';
  import type { Item } from './model.ts';
  import { talking } from './view.svelte.ts';
  // bare: the picture stands beside it already, or there is no room for it
  let { i, saying, bare = false }: { i: Item; saying: boolean; bare?: boolean } = $props();
  const about = (w: string) => { const now = topics(i); set('about ' + i.id, now.includes(w) ? now.filter((x) => x !== w) : i.about!.filter((x) => x === w || now.includes(x))); };
  const away = () => flushSync(() => { talking.delete(i.id); forget(i); });
</script>
{#snippet old()}{#if isOld(i)}<p class="old">You wrote this before the last change. <button type="button" onclick={away}>Take it away</button></p>{/if}{/snippet}
{#if saying}
  <div class="say">
    {@render old()}
    {#if i.about}<p>It is about</p><div class="chips">{#each i.about as w}<button type="button" aria-pressed={topics(i).includes(w)} onclick={() => about(w)}>{w}</button>{/each}</div>{/if}
    <Again {i} {bare} />
  </div>
{:else}{@render old()}{/if}
