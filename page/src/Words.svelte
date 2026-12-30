<script lang="ts">
  // A text. The code of another thing in it, such as D3, becomes the name of that thing, and a click says what it is or was
  import { inWords } from './model.ts';
  import { peek } from './view.svelte.ts';
  // own: the person wrote it, so their code stays where they put it
  let { t, of = '', own = false }: { t: unknown; of?: string; own?: boolean } = $props();
</script>
{#each inWords(t, of) as w}{#if typeof w === 'string'}{w}{:else}{own ? w.code + ' ' : ''}<button type="button" class="ref" aria-haspopup="dialog" onclick={(e) => { e.preventDefault(); e.stopPropagation(); peek(w.i, e.currentTarget); }}>{w.i.name}</button>{/if}{/each}
