<script lang="ts">
  import { picked, set } from './answers.svelte.ts';
  import Film from './Film.svelte';
  import type { Item, Side, Sides } from './model.ts';
  import Picture from './Picture.svelte';
  import Pictures from './Pictures.svelte';
  import Sound from './Sound.svelte';
  import Together from './Together.svelte';
  import { large } from './view.svelte.ts';
  import Words from './Words.svelte';
  let { i, side }: { i: Item; side: Sides | null } = $props();
  const list = Object.entries(i.options!), pictured = list.filter(([, o]) => o.pic).map(([k]) => k), before = (i.pics || []).length;
  const choose = (k: string) => set('pick ' + i.id, k + '|' + i.print);
  // how it is now and every answer in the same place: beside each other, and on a phone one at a time with a switch
  const films = side?.list.filter((x) => x.films.some(({ v }) => v.src)).length || 0, together = films > 1 && side!.list.every((x) => x.films.length < 2), pics = !!side?.list.some((x) => x.pics.size);
  // what is not about one of the situations is shown in general, or else in all of them
  const now = <T extends { where: string }>(l: T[]) => l.filter((x) => x.where === where || (!side!.where.includes(x.where) && (!where || !side!.where.includes('')))), big = (t: string) => t[0]!.toUpperCase() + t.slice(1), none = (x: Side) => pics && !x.films.length && !x.sounds.length;
  // svelte-ignore state_referenced_locally
  let where = $state(side?.where[0] ?? ''), see = $state(picked(i) || i.advice || list[0]![0]);
</script>
{#snippet because()}<b>My advice{i.why ? '.' : ''}</b> {#if i.why}<Words t={i.why} of={i.id} />{/if}{/snippet}
{#if side}
  <fieldset class="pick sides" data-together aria-label={i.name}>
    {#if side.where.length > 1}<div class="chips where">{#each side.where as w}<button type="button" aria-pressed={w === where} onclick={() => (where = w)}>{w ? big(w) : 'In general'}</button>{/each}</div>{/if}
    <div class="switch" role="group" aria-label="What to see">{#each side.list as x}<button type="button" aria-pressed={see === x.k} onclick={() => (see = x.k)}>{x.k}{picked(i) === x.k ? ' ✓' : ''}</button>{/each}</div>
    <div class="cols">
      {#each side.list as x (x.k)}
        {const pic = $derived(x.pics.get(where) || (x.pics.size === 1 ? [...x.pics.values()][0] : undefined))}
        <section class={['side', { on: see === x.k, chosen: picked(i) === x.k }]} aria-label={x.k}>
          <h4>{#if x.k === 'Now'}Now{:else}{x.k}. <Words t={x.text} of={i.id} />{/if}</h4>
          <div class="shows">
            {#if pic}<button type="button" class="see" aria-label="Show {x.k} large" onclick={() => large(i, pic.n)}><Picture p={pic.p} alt="{i.name}, {x.k}" /></button>{#if pic.label && !where}<small>{pic.label}</small>{/if}{:else if none(x)}<span class="nofilm">No picture of this</span>{/if}
            {#each now(x.films) as f}<Film v={f.v} bare={together} over={together ? pic?.p : undefined} alt="{i.name}, {x.k}" />{#if x.films.length > 1 && f.where}<small>{f.where}</small>{/if}{/each}
            {#if x.sounds.length}<div class="sounds">{#each now(x.sounds) as s (s.n)}<Sound {i} s={s.s} n={s.n} name={x.sounds.length > 1 && s.where ? big(s.where) : x.k === 'Now' ? 'Play how it is now' : `Play ${x.k}`} />{/each}</div>{/if}
          </div>
          <p>{#if i.advice === x.k}{@render because()}{/if}</p>
          {#if x.k === 'Now'}<span></span>{:else}<label class="choose"><input type="radio" name={i.id} value={x.k} checked={picked(i) === x.k} onchange={() => { choose(x.k); see = x.k; }}>{picked(i) === x.k ? `✓ Your choice: ${x.k}` : `Choose ${x.k}`}</label>{/if}
        </section>
      {/each}
    </div>
    {#if together && side.list.filter((x) => now(x.films).length).length > 1}{#key where}<Together n={films} />{/key}{/if}
  </fieldset>
{:else}
  <fieldset class={['pick', { pictured: pictured.length }]} aria-label={i.name}>
    {#each list as [k, o]}
      <label>
        <input type="radio" name={i.id} value={k} checked={picked(i) === k} onchange={() => choose(k)}>
        <span><b>{k}.</b> <Words t={o.text} of={i.id} />{#if i.advice === k}<small class="because">{@render because()}</small>{/if}</span>
        {#if o.pic}<Pictures {i} list={[o.pic]} first={before + pictured.indexOf(k)} named={false} />{/if}
        {#if o.video}<Film v={o.video} alt="{i.name}, {k}" />{/if}
      </label>
    {/each}
  </fieldset>
{/if}
