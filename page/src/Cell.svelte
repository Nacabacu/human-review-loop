<script lang="ts">
  // One text of a row. The person can write the right one where the wrong one stands
  import { fix, fixed } from './answers.svelte.ts';
  import { isText, type Item, type Section } from './model.ts';
  import Words from './Words.svelte';
  let { i, n, s, t, fixing = false }: { i: Item; n: number; s: Section; t: unknown; fixing?: boolean } = $props();
  const now = $derived(fixed(i, n)), can = $derived(isText(s, n));
</script>
{#if fixing && can}<label class="fix"><small>{s.cols![n]}</small><textarea rows="1" value={now ?? String(i.cells![n] ?? '')} oninput={(e) => fix(i, n, e.currentTarget.value)}></textarea></label>
{:else if now !== undefined}<s>{t}</s> <ins>{now}</ins><small class="mychange">Your change</small>
{:else}<Words {t} of={i.id} />{/if}
