<script lang="ts">
  import { isLong, media, type Pic } from './model.ts';
  let { p, alt }: { p: Pic; alt: string } = $props();
</script>
{#if p.src}
  <span class={['pic', { long: isLong(p), 'clear-back': p.clear && !p.back }]} style:background={p.back}><img loading="lazy" decoding="async" src={media[p.src]} {alt} width={p.w} height={p.h} class={p.pixel ? 'pixel' : null}></span>
{:else}
  <span class="pic none" role="img" aria-label="{alt}: no picture"></span>
{/if}
