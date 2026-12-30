<script lang="ts">
  // Shows more of a long list when the person comes near its end
  import { view } from './view.svelte.ts';
  let { by }: { by: number } = $props(); let end: HTMLElement;
  // watched anew each time: the watcher only speaks when something changes
  $effect(() => { void view.limit; const w = new IntersectionObserver((E) => { if (E.some((e) => e.isIntersecting)) view.limit += by; }, { rootMargin: '1200px' }); w.observe(end); return () => w.disconnect(); });
</script>
<div id="end" style="height:1px" bind:this={end}></div>
