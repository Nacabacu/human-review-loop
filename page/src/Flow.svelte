<script lang="ts">
  import { fine, talked } from './answers.svelte.ts';
  import { layout } from './flow.ts';
  import type { Section } from './model.ts';
  import Picture from './Picture.svelte';
  import { follow } from './view.svelte.ts';
  let { s }: { s: Section } = $props();
  const m = layout(s); let width = $state(0), whole = $state(false);
  const room = $derived((width || m.w) / m.w), small = $derived(room < .76), z = $derived(Math.min(1, small ? (whole ? Math.max(.25, room) : .76) : room));
</script>
<div>
  <div class="chips mapsize" hidden={!small}>
    {#each [['Readable', false], ['Whole map', true]] as const as [name, k]}<button type="button" aria-pressed={whole === k} onclick={() => (whole = k)}>{name}</button>{/each}
    <span class="count">{whole ? '' : 'The map goes on to the right.'}</span>
  </div>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="map" tabindex="0" role="region" aria-label="Map of {s.name}" bind:clientWidth={width}>
    <div style:width="{m.w * z}px" style:height="{m.h * z}px" style:--z={z}>
      {#each m.nodes as { node, x, y, w, h } (node.id)}
        {const pic = $derived(node.pic?.find((p) => p.src))}
        <button type="button" class={[`${node.kind}-step`, { isgood: !node.away && fine(node.item), issaid: !node.away && talked(node.item) }]} data-m={node.away ? null : node.item.id}
          style:left="{x}px" style:top="{y}px" style:width="{w}px" style:height="{h}px" onclick={() => follow(node.item, null, 'the map')}>{#if pic}<Picture p={pic} alt="" />{/if}{node.name}</button>
      {/each}
      <svg width={m.w} height={m.h} aria-hidden="true">
        <defs><marker id="tip" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L8 4L0 8z" /></marker></defs>
        {#each m.paths as p}<path d={p.d} marker-end="url(#tip)" class={p.back ? 'again' : 'on'} />{/each}
        {#each m.texts as t}<text x={t.x} y={t.y}>{t.t}</text>{/each}
      </svg>
    </div>
  </div>
</div>
