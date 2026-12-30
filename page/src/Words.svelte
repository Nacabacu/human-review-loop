<script lang="ts">
  // A text. The code of another thing in it, such as D3, becomes a button with the name of that thing
  import { inWords } from './model.ts';
  import { peek } from './view.svelte.ts';
  let { t, of = '' }: { t: unknown; of?: string } = $props();
</script>
{#each inWords(t, of) as w}{#if typeof w === 'string'}{w}{:else}<button type="button" class="ref" aria-haspopup="dialog" onclick={(e) => { e.preventDefault(); e.stopPropagation(); peek(w.i, e.currentTarget); }}><b>{w.code}</b> {w.i.name}</button>{/if}{/each}
