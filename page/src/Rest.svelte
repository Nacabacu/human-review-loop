<script lang="ts">
  // One press for all questions that the person leaves to the agent. A question with a comment is left alone: the person has said something else about it.
  import { tick } from 'svelte';
  import { isOpen, picked, set } from './answers.svelte.ts';
  import type { Item } from './model.ts';
  let { list }: { list: Item[] } = $props();
  let took: string[] = $state([]), box: HTMLElement;
  const rest = $derived(list.filter((i) => i.options && i.advice && isOpen(i))), mine = $derived(list.filter((i) => took.includes(i.id) && picked(i) === i.advice)), n = (k: number) => (k === 1 ? '1 question' : `${k} questions`);
  // the button that was pressed goes away, so the next one gets the keyboard
  async function press(work: () => void) { work(); await tick(); box.querySelector('button')?.focus({ preventScroll: true }); }
  const take = () => { const now = rest; took = [...mine, ...now].map((i) => i.id); for (const i of now) set('pick ' + i.id, i.advice + '|' + i.print); };
  const undo = () => { for (const i of mine) set('pick ' + i.id); took = []; };
</script>
<div class="rest" bind:this={box}>
  <span role="status">{#if mine.length}My advice is taken for {n(mine.length)}.{/if}</span>
  {#if mine.length}<button type="button" class="small" onclick={() => press(undo)}>Undo</button>{/if}
  {#if rest.length > 1 || (rest.length && mine.length)}<button type="button" onclick={() => press(take)}>Take my advice for the {n(rest.length)} not answered here</button>{/if}
</div>
