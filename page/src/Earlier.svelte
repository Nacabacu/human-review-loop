<script lang="ts">
  // The rounds before the last one, newest first, each with what the thing looked like then
  import { allPics, closeUp, oldPics, type Item } from './model.ts';
  import Spotted from './Spotted.svelte';
  import { large } from './view.svelte.ts';
  import Words from './Words.svelte';
  let { i }: { i: Item } = $props();
  const list = $derived((i.said || []).slice(0, -1).reverse()), first = $derived(allPics(i).length), old = $derived(oldPics(i));
</script>
{#if list.length}
  <details class="earlier">
    <summary>Earlier: {list.length} round{list.length > 1 ? 's' : ''}</summary>
    {#each list as r}
      <div class={{ bare: !r.pic }}>
        {#if r.pic}<button type="button" aria-label="Show round {r.round} large" onclick={() => large(i, first + old.findIndex((p) => p.label === 'Round ' + r.round))}><Spotted p={r.pic} alt="{i.name}, round {r.round}" {...closeUp([{ p: r.pic }])} /></button>{/if}
        <dl>
          <div><dt>Round {r.round}, you said</dt><dd>{#if r.words.length}<Words t={r.words.join('\n')} of={i.id} own />{/if}{#each r.spots || [] as s}<span class="spot"><b class="num">{s.n}</b><Words t={s.t} of={i.id} own /></span>{/each}</dd></div>
          <div><dt>{r.no ? 'Not done' : 'I did'}</dt><dd><Words t={r.did || 'Nothing yet.'} of={i.id} /></dd></div>
        </dl>
      </div>
    {/each}
  </details>
{/if}
