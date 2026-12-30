<script lang="ts">
  // What is wrong: tap the place, tap a reason, write, or all of it. The same box everywhere
  import { flushSync } from 'svelte';
  import { forget, onlyWrong, reasons, reasonsFor, S, set, spot, status, talked } from './answers.svelte.ts';
  import { allPics, front, live, media, type Item } from './model.ts';
  import { large, talking } from './view.svelte.ts';
  let { i, bare = false }: { i: Item; bare?: boolean } = $props();
  // the picture of now, and of several the one the person had pointed at
  const all = $derived(allPics(i)), n = $derived.by(() => { const at = all.find((p) => p.pins && p.tag)?.pair, k = all.findIndex((p) => p.now && p.src && (at === undefined || p.pair === at)); return k >= 0 ? k : i.said ? all.findLastIndex((p) => p.src && !p.tag) : front(i); }), p = $derived(bare || i.options || !all[n]?.src ? undefined : all[n]), label = $derived(p?.label || String(n + 1)), at = $derived(spot(i)), list = $derived(reasonsFor(i));
  function tap(e: MouseEvent) {
    if (!e.detail) return large(i, n); // from the keyboard there is no place
    const r = (e.currentTarget as HTMLElement).querySelector('img')!.getBoundingClientRect(), of = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 100);
    talking.add(i.id); set('spot ' + i.id, { p: label, x: of((e.clientX - r.left) / r.width), y: of((e.clientY - r.top) / r.height) });
  }
  const write = (e: Event) => { const t = (e.currentTarget as HTMLTextAreaElement).value; talking.add(i.id); set('say ' + i.id, t.trim() ? t : ''); };
  const why = (w: string) => { const now = reasons(i), next = list.filter((x) => (x === w ? !now.includes(x) : now.includes(x))); talking.add(i.id); set('why ' + i.id, next.length ? next : now.includes('Not right') ? ['Not right'] : []); };
  const away = () => flushSync(() => { talking.delete(i.id); forget(i); });
</script>
<div class={['again', { bare: !p }]}>
  {#if p}<div class={{ wide: p.w! > p.h! }}><p>Tap the place</p><button type="button" class="tap" aria-label="Tap the place on the picture" onclick={tap}><img src={media[p.src!]} alt="" class={p.pixel ? 'pixel' : null}>{#if at?.p === label}<i class="ring" style:left="{at.x}%" style:top="{at.y}%"></i>{/if}</button></div>{/if}
  <div>
    <p>{i.options ? 'Say it in your own words, or choose above.' : 'What is wrong? Tap one, write, or both.'}</p>
    {#if !i.options}<div class="chips">{#each list as w}<button type="button" aria-pressed={reasons(i).includes(w)} onclick={() => why(w)}>{w}</button>{/each}</div>{/if}
    <textarea aria-label="Your comment on {i.name}" placeholder="Say it in your own words, in any language" value={S.v['say ' + i.id] || ''} oninput={write}></textarea>
    {#if talked(i)}<p class="kept" role="status">✓ {onlyWrong(i) ? 'Saved as "Not right". Say more if you like.' : 'Saved on this page.'} Press {live && status.connected ? 'Send' : 'Copy'} when you are done.</p>{/if}
    <button type="button" class="cancel" onclick={away}>{talked(i) ? 'Remove comment' : 'Cancel'}</button>
  </div>
</div>
