<script lang="ts">
  // "Still not right": tap the place, tap a reason, write, or all of it
  import { flushSync } from 'svelte';
  import { forget, REASONS, reasons, S, set, spot } from './answers.svelte.ts';
  import { allPics, media, type Item } from './model.ts';
  import { large, talking } from './view.svelte.ts';
  let { i, write, inRow = false }: { i: Item; write: (e: Event) => void; inRow?: boolean } = $props();
  // the picture of now, and of several the one the person had pointed at
  const all = $derived(allPics(i)), n = $derived.by(() => { const at = all.find((p) => p.pins && p.tag)?.pair, k = all.findIndex((p) => p.now && p.src && (at === undefined || p.pair === at)); return k >= 0 ? k : all.findLastIndex((p) => p.src && !p.tag); }), p = $derived(inRow ? undefined : all[n]), label = $derived(p?.label || String(n + 1)), at = $derived(spot(i));
  function tap(e: MouseEvent) {
    if (!e.detail) return large(i, n); // from the keyboard there is no place
    const r = (e.currentTarget as HTMLElement).querySelector('img')!.getBoundingClientRect(), of = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 100);
    talking.add(i.id); set('spot ' + i.id, { p: label, x: of((e.clientX - r.left) / r.width), y: of((e.clientY - r.top) / r.height) });
  }
  const why = (w: string) => { const now = reasons(i); talking.add(i.id); set('why ' + i.id, REASONS.filter((x) => (x === w ? !now.includes(x) : now.includes(x)))); };
  const cancel = () => flushSync(() => { talking.delete(i.id); forget(i); });
</script>
<div class={['again', { bare: !p }]}>
  {#if p}<div class={{ wide: p.w! > p.h! }}><p>Tap the place</p><button type="button" class="tap" aria-label="Tap the place on the picture" onclick={tap}><img src={media[p.src!]} alt="" class={p.pixel ? 'pixel' : null}>{#if at?.p === label}<i class="ring" style:left="{at.x}%" style:top="{at.y}%"></i>{/if}</button></div>{/if}
  <div>
    <p>What is wrong? Tap one, write, or both.</p>
    <div class="chips">{#each REASONS as w}<button type="button" aria-pressed={reasons(i).includes(w)} onclick={() => why(w)}>{w}</button>{/each}</div>
    <textarea aria-label="Your comment on {i.name}" placeholder="Say it in your own words, in any language" value={S.v['say ' + i.id] || ''} oninput={write}></textarea>
    <button type="button" class="cancel" onclick={cancel}>Cancel</button>
  </div>
</div>
