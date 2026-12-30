<script lang="ts">
  import { picked, set } from './answers.svelte.ts';
  import Film from './Film.svelte';
  import type { Item, sides } from './model.ts';
  import Picture from './Picture.svelte';
  import Pictures from './Pictures.svelte';
  import Together from './Together.svelte';
  import { large } from './view.svelte.ts';
  import Words from './Words.svelte';
  let { i, side }: { i: Item; side: ReturnType<typeof sides> } = $props();
  const list = Object.entries(i.options!), pictured = list.filter(([, o]) => o.pic).map(([k]) => k), before = (i.pics || []).length, films = list.filter(([, o]) => o.video?.src).length;
  const choose = (k: string) => set('pick ' + i.id, k + '|' + i.print);
  // how it is now and every answer in the same place: beside each other, and on a phone one at a time with a switch
  // svelte-ignore state_referenced_locally
  let where = $state(side?.where[0] ?? ''), see = $state(picked(i) || i.advice || list[0]![0]);
</script>
{#snippet because()}<b>My advice{i.why ? '.' : ''}</b> {#if i.why}<Words t={i.why} of={i.id} />{/if}{/snippet}
{#if side}
  <fieldset class="pick sides" aria-label={i.name}>
    {#if side.where.length > 1}<div class="chips where">{#each side.where as w}<button type="button" aria-pressed={w === where} onclick={() => (where = w)}>{w ? w[0]!.toUpperCase() + w.slice(1) : 'In general'}</button>{/each}</div>{/if}
    <div class="switch" role="group" aria-label="What to see">{#each side.list as x}<button type="button" aria-pressed={see === x.k} onclick={() => (see = x.k)}>{x.k}{picked(i) === x.k ? ' ✓' : ''}</button>{/each}</div>
    <div class="cols">
      {#each side.list as x (x.k)}
        {const pic = $derived(x.pics.get(where) || (x.pics.size === 1 ? [...x.pics.values()][0] : undefined))}
        <section class={['side', { on: see === x.k, chosen: picked(i) === x.k }]} aria-label={x.k}>
          <h4>{#if x.k === 'Now'}Now{:else}{x.k}. <Words t={x.text} of={i.id} />{/if}</h4>
          {#if pic}<button type="button" class="see" aria-label="Show {x.k} large" onclick={() => large(i, pic.n)}><Picture p={pic.p} alt="{i.name}, {x.k}" /></button>{:else}<span class="nofilm">No picture of this</span>{/if}
          <p>{#if i.advice === x.k}{@render because()}{/if}</p>
          {#if x.k === 'Now'}<span></span>{:else}<label class="choose"><input type="radio" name={i.id} value={x.k} checked={picked(i) === x.k} onchange={() => { choose(x.k); see = x.k; }}>{picked(i) === x.k ? `✓ Your choice: ${x.k}` : `Choose ${x.k}`}</label>{/if}
        </section>
      {/each}
    </div>
  </fieldset>
{:else}
  <fieldset class={['pick', { pictured: pictured.length || films }]} data-together aria-label={i.name}>
    {#each list as [k, o]}
      <label>
        <input type="radio" name={i.id} value={k} checked={picked(i) === k} onchange={() => choose(k)}>
        <span><b>{k}.</b> <Words t={o.text} of={i.id} />{#if i.advice === k}<small class="because">{@render because()}</small>{/if}</span>
        {#if o.pic}<Pictures {i} list={[o.pic]} first={before + pictured.indexOf(k)} named={false} />{/if}
        {#if o.video}<Film v={o.video} bare={films > 1} alt="{i.name}, {k}" />{/if}
      </label>
    {/each}
    {#if films > 1}<Together n={films} />{/if}
  </fieldset>
{/if}
