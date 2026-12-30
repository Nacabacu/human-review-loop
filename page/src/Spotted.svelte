<script lang="ts">
  // A picture with a ring around what the person pointed at. Of a tall one only the part around it
  import { media, shape, type Pic } from './model.ts';
  let { p, alt, top = 0, part = 1 }: { p: Pic; alt: string; top?: number; part?: number } = $props();
</script>
<span class={['pic', 'spotted', { 'clear-back': p.clear && !p.back }]} style:background={p.back} style:aspect-ratio={shape(p) / part}>
  <img decoding="async" src={media[p.src!]} {alt} class={p.pixel ? 'pixel' : null} style:top="{-100 * top / part}%">
  {#each p.pins || [] as [x, y, n]}<i class="ring" style:left="{x}%" style:top="{(y - top * 100) / part}%"><b>{n}</b></i>{/each}
</span>
