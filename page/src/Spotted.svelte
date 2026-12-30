<script lang="ts">
  // A picture with a ring around what the person pointed at. Of a tall one only the part around it
  import { media, shape, type Pic } from './model.ts';
  // mine: the places of this answer, beside those of the round before
  let { p, alt, top = 0, part = 1, mine = [] }: { p: Pic; alt: string; top?: number; part?: number; mine?: [number, number, number | ''][] } = $props();
</script>
<span class={['pic', 'spotted', { 'clear-back': p.clear && !p.back }]} style:background={p.back} style:aspect-ratio={shape(p) / part} style:--most="{440 * shape(p) / part}px">
  <img decoding="async" src={media[p.src!]} {alt} class={p.pixel ? 'pixel' : null} style:top="{-100 * top / part}%">
  {#each [...(p.pins || []), ...mine] as [x, y, n]}<i class="ring" style:left="{x}%" style:top="{(y - top * 100) / part}%">{#if n}<b>{n}</b>{/if}</i>{/each}
</span>
