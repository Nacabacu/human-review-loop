<script lang="ts">
  // A picture with a frame around each text of the table beside it. The text and its frame light up together.
  import { type Item, type Pic } from './model.ts';
  import Picture from './Picture.svelte';
  import { large } from './view.svelte.ts';
  let { i, p, n, texts, lit, light, show }: { i: Item; p: Pic; n: number; texts: { i: Item; no: number }[]; lit: string; light: (id: string) => void; show: (id: string) => void } = $props();
  let pane: HTMLElement;
  // a long picture moves so that the text can be seen, and the page stays where it is
  $effect(() => {
    const f = [...pane.querySelectorAll<HTMLElement>('.frame')].find((x) => x.dataset.of === lit); if (!f) return;
    const a = f.offsetTop - pane.scrollTop; if (a < 0 || a + Math.min(f.offsetHeight, pane.clientHeight) > pane.clientHeight) pane.scrollTo({ top: f.offsetTop - Math.max(20, (pane.clientHeight - f.offsetHeight) / 2), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  });
</script>
<div class="marked" bind:this={pane}>
  <div>
    <button type="button" aria-label="Show {i.head || i.name} large" onclick={() => large(i, n)}><Picture {p} alt={i.head || i.name} /></button>{#each p.pins || [] as [x, y, k]}<i class="ring" style:left="{x}%" style:top="{y}%"><b>{k}</b></i>{/each}
    {#each texts as t (t.i.id)}{#each t.i.at! as b, k}
      <button type="button" tabindex="-1" class={['frame', { lit: lit === t.i.id, end: b[0]! + b[2]! > 90 }]} data-of={t.i.id} style:left="{b[0]}%" style:top="{b[1]}%" style:width="{b[2]}%" style:height="{b[3]}%" aria-label="Go to text {t.no}" onpointerenter={() => light(t.i.id)} onclick={() => show(t.i.id)}>{#if !k}<b>{t.no}</b>{/if}</button>
    {/each}{/each}
  </div>
</div>
