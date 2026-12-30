<script lang="ts">
  import { goBack, view } from './view.svelte.ts';
</script>
{#if view.back}<button type="button" id="return" onclick={goBack}>← Back to {view.back.name}</button>{/if}
