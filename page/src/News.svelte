<script lang="ts">
  // The last thing the person said about this, and what was done about it. Earlier.svelte has the rounds before
  import { items, type Item } from './model.ts';
  import { follow } from './view.svelte.ts';
  import Words from './Words.svelte';
  let { i }: { i: Item } = $props();
  const r = $derived(i.said?.at(-1));
</script>
{#if i.lost || r}
  <div class={['news', { lost: i.lost, asked: r }]}>
    {#if i.lost}
      <p><b>You approved this in round {i.lost.round}.</b> {i.lost.gone ? 'It is not on the page any more.' : `It has changed since: ${i.lost.what!.join(', ')}.`}</p>
      <dl>
        {#if i.lost.was?.length}<div><dt>It was</dt><dd><Words t={i.lost.was.join('\n')} of={i.id} /></dd></div>{/if}
        <div><dt>Why</dt><dd><Words t={i.lost.why || 'Nobody has said why. It may be a mistake.'} of={i.id} /></dd></div>
      </dl>
    {/if}
    {#if r}
      <dl>
        <div><dt>You said</dt><dd>{#if r.words.length}<Words t={r.words.join('\n')} of={i.id} own />{/if}{#each r.spots || [] as s}<span class="spot"><b class="num">{s.n}</b><Words t={s.t} of={i.id} own /></span>{/each}</dd></div>
        <div class={{ no: r.no }}><dt>{r.no ? 'Not done' : 'I did'}</dt><dd><Words t={r.did || 'Nothing yet.'} of={i.id} /></dd></div>
        {#if r.was}<div><dt>It was</dt><dd class="was"><Words t={r.was.join('\n')} of={i.id} /></dd></div>{/if}
      </dl>
    {/if}
    {#if i.see?.length}<div class="exits">See it at {#each i.see as id}<button type="button" onclick={(e) => follow(items.get(id)!, e.currentTarget)}>{items.get(id)!.name}</button>{/each}</div>{/if}
  </div>
{/if}
