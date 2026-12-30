<script lang="ts">
  import { picked, set } from './answers.svelte.ts';
  import Film from './Film.svelte';
  import type { Item } from './model.ts';
  import Pictures from './Pictures.svelte';
  import Together from './Together.svelte';
  import Words from './Words.svelte';
  let { i }: { i: Item } = $props();
  const list = Object.entries(i.options!), pictured = list.filter(([, o]) => o.pic).map(([k]) => k), before = (i.pics || []).length, films = list.filter(([, o]) => o.video?.src).length;
</script>
<fieldset class={['pick', { pictured: pictured.length || films }]} data-together aria-label={i.name}>
  {#each list as [k, o]}
    <label>
      <input type="radio" name={i.id} value={k} checked={picked(i) === k} onchange={() => set('pick ' + i.id, k + '|' + i.print)}>
      <span><b>{k}.</b> <Words t={o.text} of={i.id} /></span>
      {#if i.advice === k}<em>My advice</em>{/if}
      {#if o.pic}<Pictures {i} list={[o.pic]} first={before + pictured.indexOf(k)} named={false} />{/if}
      {#if o.video}<Film v={o.video} bare={films > 1} alt="{i.name}, {k}" />{/if}
    </label>
  {/each}
  {#if films > 1}<Together n={films} />{/if}
</fieldset>
