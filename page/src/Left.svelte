<script lang="ts">
  import { left } from './answers.svelte.ts';
  import type { Part } from './model.ts';
  let { p }: { p: Part } = $props(); const n = $derived(left(p));
</script>
<em class="left" aria-label={n ? n + ' open' : 'all done'}>{n || '✓'}</em>
