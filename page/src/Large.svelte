<script lang="ts">
  // One picture large, with numbered spots
  import { tick } from 'svelte';
  import { allPins, set, type Pin } from './answers.svelte.ts';
  import { allPics, isLong, items, media, oldPics, paired } from './model.ts';
  import { closeLarge, large, step, view } from './view.svelte.ts';
  let box: HTMLDialogElement, stage = $state<HTMLElement>();
  const i = $derived(view.large ? items.get(view.large.id)! : null), n = $derived(view.large?.n ?? 0), now = $derived(i ? allPics(i) : []), list = $derived(i ? [...now, ...oldPics(i)] : []), old = $derived(n >= now.length), p = $derived(list[n]), label = $derived(p?.label || String(n + 1));
  const groups = $derived(paired(list)), mine = $derived(groups.pairs.find((l) => l.some((x) => x.n === n)));
  const here = $derived(i && !old ? allPins(i).map((q, k) => ({ q, k })).filter(({ q }) => q.p === label) : []);
  $effect(() => { if (view.large && !box.open) box.showModal(); else if (!view.large && box.open) box.close(); });
  // pixel art grows by whole steps. A drawing (SVG) often has no size of its own, and would be shown with none
  let own = $state(0); const isSvg = $derived(!!p?.src && media[p.src]!.startsWith('data:image/svg'));
  const width = $derived(!p?.src ? null : p.pixel && p.w ? Math.min(8, Math.max(1, Math.floor(Math.min(innerWidth * .8 / p.w, innerHeight * .6 / p.h!)))) * p.w + 'px' : isSvg && own ? Math.round(Math.min(innerWidth * .8, innerHeight * .66 * own)) + 'px' : null);
  const loaded = (e: Event) => { const m = e.currentTarget as HTMLImageElement; own = m.naturalWidth / m.naturalHeight || 1; };
  const focus = async (k: number) => { await tick(); box.querySelectorAll<HTMLElement>('#pins textarea')[k]?.focus(); };
  function point(e: MouseEvent) {
    if (!i || !p?.src || old || (e.target as Element).closest('.pin')) return; const r = stage!.querySelector('img')!.getBoundingClientRect();
    const pin: Pin = { p: label, x: Math.round((e.clientX - r.left) / r.width * 100), y: Math.round((e.clientY - r.top) / r.height * 100), t: '' };
    set('pins ' + i.id, [...allPins(i).filter((q) => q.t.trim()), pin]); focus(here.length - 1);
  }
  const write = (k: number, t: string) => set('pins ' + i!.id, allPins(i!).map((q, j) => (j === k ? { ...q, t } : q)));
  function keys(e: KeyboardEvent) {
    if (!i || (e.target as Element).tagName === 'TEXTAREA' || !/^Arrow(Left|Right)$/.test(e.key)) return; const d = e.key === 'ArrowRight' ? 1 : -1; if (list[n + d]) large(i, n + d); else step(d);
  }
</script>
<!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<dialog id="big" aria-labelledby="big-title" bind:this={box} onclick={(e) => { if (e.target === box) closeLarge(); }} onclose={() => { if (!box.open) closeLarge(); }} onkeydown={keys}>
  {#if i && p}
    <header><button type="button" id="prev" onclick={() => step(-1)}>Previous</button><h3 id="big-title">{i.name}</h3><button type="button" id="following" onclick={() => step(1)}>Next</button><button type="button" id="shut" onclick={closeLarge}>Close</button></header>
    <div id="views" class="chips">
      {#if groups.pairs.length + groups.rest.length > 1}
        {#each groups.pairs as l}<button type="button" aria-pressed={l === mine} onclick={() => large(i, (l.find((x) => x.p.tag === p.tag) || l.at(-1)!).n)}>{l[0]!.p.pair || 'The picture'}</button>{/each}
        {#each groups.rest as { p: q, n: k }}<button type="button" aria-pressed={k === n} onclick={() => large(i, k)}>{q.label || k + 1}</button>{/each}
      {/if}
    </div>
    {#if mine && mine.length > 1}<div id="states" class="chips">{#each mine as { p: q, n: k }}<button type="button" aria-pressed={k === n} onclick={() => large(i, k)}>{q.tag}</button>{/each}</div>{/if}
    <div class={{ long: isLong(p), old }} id="stage" bind:this={stage} onclick={point}>
      {#key p.src}{#if p.src}<img src={media[p.src]} alt={i.name + (p.label ? ', ' + p.label : '')} class={p.pixel ? 'pixel' : null} style:background={p.back} style:width onload={loaded}>{:else}<span class="pic none"></span>{/if}{/key}
      {#each p.pins || [] as [x, y, n]}<i class="ring" style:left="{x}%" style:top="{y}%"><b>{n}</b></i>{/each}
      {#each here as { q }, k}<button type="button" class="pin" aria-label="Spot {k + 1}" style:left="{q.x}%" style:top="{q.y}%" onclick={() => focus(k)}>{k + 1}</button>{/each}
    </div>
    <p id="aim">{old ? 'This is how it was then.' : p.src ? 'Click the picture to point at something.' : 'There is no picture.'}</p>
    <div id="pins">
      {#each here as { q, k }, no (k)}<div><b>{no + 1}.</b><textarea rows="1" aria-label="Comment on spot {no + 1}" placeholder="What should change here?" value={q.t} oninput={(e) => write(k, e.currentTarget.value)}></textarea><button type="button" onclick={() => set('pins ' + i.id, allPins(i).filter((_, j) => j !== k))}>Remove</button></div>{/each}
    </div>
  {/if}
</dialog>
