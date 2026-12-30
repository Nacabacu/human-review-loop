<script lang="ts">
  // The last thing the person said about this, and what was done about it. Earlier.svelte has the rounds before
  import { items, type Item } from './model.ts';
  import { follow } from './view.svelte.ts';
  import Words from './Words.svelte';
  let { i }: { i: Item } = $props();
  const r = $derived(i.said?.at(-1)), l = $derived(i.lost);
</script>
{#if l || r}
  <!-- red only when nobody has said why: that one may be a mistake -->
  <div class={['news', { lost: l && !l.why, calm: l?.why, asked: r }]}>
    {#if l}
      <p>{#if l.gone}<b>{l.asked ? 'This was done as you asked' : 'You approved this'} in round {l.round}.</b> It is not on the page any more.{:else}<b>Changed since {l.asked ? 'it was done as you asked' : 'your yes'}:</b> {l.what!.join(', ')}.{/if} {#if l.why}<Words t={l.why} of={i.id} />{:else}<b>Nobody has said why. It may be a mistake.</b>{/if}</p>
      {#if l.was?.length}<dl><div><dt>It was</dt><dd><Words t={l.was.join('\n')} of={i.id} /></dd></div></dl>{/if}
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
