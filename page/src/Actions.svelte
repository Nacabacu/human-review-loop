<script lang="ts">
  import { flushSync, tick } from 'svelte';
  import type { Snippet } from 'svelte';
  import { picked, set, ticked } from './answers.svelte.ts';
  import { treesWith, type Item } from './model.ts';
  import { showTrees, talking, view } from './view.svelte.ts';
  let { i, saying, inRow = false, children }: { i: Item; saying: boolean; inRow?: boolean; children?: Snippet } = $props();
  const yes = $derived(i.lost?.gone ? 'Fine without it' : i.said?.at(-1)?.no ? 'Fine, leave it' : 'Looks good');
  const trees = $derived(inRow ? undefined : treesWith.get(i.id)), kin = $derived(!!trees && (trees.length > 1 || view.section?.key !== trees[0]!.home.key));
  async function talk(e: MouseEvent) {
    const box = (e.currentTarget as HTMLElement).closest('[data-i]'); flushSync(() => { talking.add(i.id); }); await tick(); box?.querySelector<HTMLElement>('.say textarea')?.focus({ preventScroll: matchMedia('(pointer:fine)').matches });
  }
</script>
<div class="acts">
  {#if i.tick}<button type="button" class="good" aria-pressed={ticked(i)} onclick={() => set('ok ' + i.id, ticked(i) ? '' : i.print)}>{ticked(i) ? '✓ ' : ''}{yes}</button>{/if}
  {#if i.options}<button type="button" class="undo" hidden={!picked(i)} onclick={() => set('pick ' + i.id)}>Take my answer away</button>{/if}
  {@render children?.()}
  <button type="button" class="talk" hidden={saying} onclick={talk}>{i.options ? 'Something else…' : i.said ? 'Still not right' : 'Comment'}</button>
  {#if kin}<button type="button" class="kin" onclick={() => showTrees(i)}>{trees!.length > 1 ? `All ${trees!.length} trees with it` : 'Its family tree'}</button>{/if}
</div>
