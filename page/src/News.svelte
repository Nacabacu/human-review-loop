<script lang="ts">
  // What happened to a thing since the person last spoke about it
  import { items, type Item } from './model.ts';
  import { visit } from './view.svelte.ts';
  let { i }: { i: Item } = $props();
</script>
{#if i.lost || i.said}
  <div class={['news', { lost: i.lost || i.said?.at(-1)?.no }]}>
    {#if i.lost}
      <p><b>You approved this in round {i.lost.round}.</b> {i.lost.gone ? 'It is not on the page any more.' : `It has changed since: ${i.lost.what!.join(', ')}.`}</p>
      <dl>
        {#if i.lost.was?.length}<div><dt>It was</dt><dd>{i.lost.was.join('\n')}</dd></div>{/if}
        <div><dt>Why</dt><dd>{i.lost.why || 'Nobody has said why. It may be a mistake.'}</dd></div>
      </dl>
    {/if}
    {#if i.said}
      <dl>
        {#each i.said as r}
          <div><dt>You said{i.said.length > 1 ? ', round ' + r.round : ''}</dt><dd>{r.words.join('\n')}</dd></div>
          <div><dt>{r.no ? 'Not done' : 'I did'}</dt><dd>{r.did || 'Nothing yet.'}</dd></div>
        {/each}
      </dl>
    {/if}
    {#if i.see?.length}<div class="exits">See it at {#each i.see as id}<button type="button" onclick={() => visit(items.get(id))}>{items.get(id)!.name}</button>{/each}</div>{/if}
  </div>
{/if}
