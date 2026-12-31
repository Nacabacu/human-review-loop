<script lang="ts">
  // One picture large, with numbered spots, and the answer below it
  import { tick } from 'svelte';
  import Again from './Again.svelte';
  import { allPins, picked, pins, reasons, said, set, spot, ticked, wrong, type Pin } from './answers.svelte.ts';
  import { allPics, face, forTiles, isBefore, isLong, items, media, oldPics, paired, sides, type Pic } from './model.ts';
  import { closeLarge, large, listNow, step, talking, view } from './view.svelte.ts';
  let box: HTMLDialogElement, stage = $state<HTMLElement>();
  const i = $derived(view.large ? items.get(view.large.id)! : null), n = $derived(view.large?.n ?? 0), now = $derived(i ? allPics(i) : []), list = $derived(i ? [...now, ...oldPics(i)] : []), p = $derived(list[n]), gone = $derived(n >= now.length), old = $derived(gone || isBefore(p)), label = $derived(p?.label || String(n + 1));
  const groups = $derived(paired(list)), mine = $derived(groups.pairs.find((l) => l.some((x) => x.n === n)));
  const here = $derived(i && n < now.length ? allPins(i).map((q, k) => ({ q, k })).filter(({ q }) => q.p === label) : []);
  // which answer of a question this picture belongs to
  const option = $derived.by(() => { if (!i?.options || !p) return ''; const s = sides(i)?.list.find((x) => [...x.pics.values()].some((y) => y.n === n)); return s ? (s.k === 'Now' ? '' : s.k) : n >= (i.pics || []).length && i.options[p.label] ? p.label : ''; });
  const row = $derived(!i || !view.section || view.section.trees ? [] : view.walk || listNow().filter((x) => face(x)?.src).map((x) => x.id)), place = $derived(i ? row.indexOf(i.id) : -1), saying = $derived(!!i && (talking.has(i.id) || !!said(i) || !!reasons(i).length || !!spot(i)));
  $effect(() => { if (view.large && !box.open) box.showModal(); else if (!view.large && box.open) box.close(); });
  $effect(() => { void view.large?.id; box.scrollTop = 0; });
  // pixel art grows by whole steps. A drawing (SVG) often has no size of its own, and would be shown with none
  let own = $state(0); const isSvg = $derived(!!p?.src && media[p.src]!.startsWith('data:image/svg')), room = () => (innerWidth < 561 ? innerWidth : innerWidth * .8);
  // before and after grow by the same, and are equally wide: only what has changed may move
  // how many comments are on these pictures, so that nobody looks for what they have written
  const notes = (l: { p: Pic; n: number }[]) => (i ? pins(i).filter((q) => l.some((x) => x.n < now.length && (x.p.label || String(x.n + 1)) === q.p)).length : 0);
  const both = $derived((mine || []).filter((x) => x.p.src && x.p.w).map((x) => x.p)), times = (q: Pic) => Math.min(8, Math.floor(Math.min(room() / q.w!, innerHeight * .6 / q.h!))), wide = (q: Pic) => Math.min(q.w!, room(), isLong(q) ? Infinity : innerHeight * (innerWidth < 561 ? .62 : .66) * q.w! / q.h!);
  // a width that is set here has the height in it already. A second limit from the style would pull the picture out of shape
  const uneven = $derived(both.length > 1 && both.some((q) => q.w !== both[0]!.w || q.h !== both[0]!.h));
  const width = $derived(!p?.src ? null : p.pixel && p.w && [p, ...both].every(times) ? Math.min(...[p, ...both].map(times)) * p.w + 'px' : (uneven || p.pixel) && p.w ? Math.floor(Math.min(...[p, ...both].map(wide))) + 'px' : isSvg && own ? Math.round(Math.min(room(), innerHeight * .66 * own)) + 'px' : null);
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
  // one by one, a yes leads on to the next thing
  function good() { const x = i!, yes = !ticked(x); set('ok ' + x.id, yes ? x.print : ''); if (yes && view.walk) step(1); }
  async function bad() { const x = i!; talking.add(x.id); if (x.tick) wrong(x); await tick(); box.querySelector('#answerbox')?.scrollIntoView({ block: 'nearest' }); }
</script>
{#snippet count(k: number)}{#if k}<b class="notes" role="img" aria-label={k === 1 ? '1 comment' : k + ' comments'}>{k}</b>{/if}{/snippet}
<!-- only Close and Esc end it: a click beside a button is no wish to leave, and a review is many clicks -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<dialog id="big" aria-labelledby="big-title" bind:this={box} onclose={() => { if (!box.open) closeLarge(); }} onkeydown={keys}>
  {#if i && p}
    <header><button type="button" id="prev" aria-label="Previous" onclick={() => step(-1)}><i aria-hidden="true">‹</i><span>Previous</span></button><h3 id="big-title">{i.name}</h3>{#if row.length > 1 && place >= 0}<small>{place + 1} of {row.length}</small>{/if}<button type="button" id="following" aria-label="Next" onclick={() => step(1)}><span>Next</span><i aria-hidden="true">›</i></button><button type="button" id="shut" onclick={closeLarge}>Close</button></header>
    <div id="views" class="chips">
      {#if groups.pairs.length + groups.rest.length > 1}
        {#each groups.pairs as l}<button type="button" aria-pressed={l === mine} onclick={() => large(i, (l.find((x) => x.p.tag === p.tag) || l.at(-1)!).n)}>{l[0]!.p.pair || 'The picture'}{@render count(notes(l))}</button>{/each}
        {#each groups.rest as { p: q, n: k }}<button type="button" aria-pressed={k === n} onclick={() => large(i, k)}>{q.label || k + 1}{@render count(notes([{ p: q, n: k }]))}</button>{/each}
      {/if}
    </div>
    {#if mine && mine.length > 1}<div id="states" class="chips">{#each mine as { p: q, n: k }}<button type="button" aria-pressed={k === n} onclick={() => large(i, k)}>{q.tag}{@render count(notes([{ p: q, n: k }]))}</button>{/each}</div>{/if}
    <div class={{ long: isLong(p), old, high: !!p.w && p.w < p.h! }} id="stage" bind:this={stage} onclick={point}>
      <!-- one picture, whose source changes: the old one stays until the new one is there, so nothing blinks -->
      {#if p.src}<img decoding="sync" src={media[p.src]} alt={i.name + (p.label ? ', ' + p.label : '')} class={p.pixel ? 'pixel' : null} style:background={p.back} style:width style:max-height={width && 'none'} onload={loaded}>{:else}<span class="pic none"></span>{/if}
      {#each p.pins || [] as [x, y, n]}<i class="ring" style:left="{x}%" style:top="{y}%"><b>{n}</b></i>{/each}
      {#each here as { q }, k}<button type="button" class="pin" aria-label="Spot {k + 1}" style:left="{q.x}%" style:top="{q.y}%" onclick={() => focus(k)}>{k + 1}</button>{/each}
    </div>
    <p id="aim">{old ? 'This is how it was then.' : p.src ? 'Tap the picture to point at something.' : 'There is no picture.'}</p>
    {#if view.section && forTiles(view.section) && (i.text || i.facts)}<p class="about">{i.text}{#each i.facts || [] as [k, v]} <span>{k} <b>{v}</b></span>{/each}</p>{/if}
    <div id="pins">
      {#each here as { q, k }, no (k)}<div><b>{no + 1}.</b><textarea rows="1" aria-label="Comment on spot {no + 1}" placeholder="What should change here?" value={q.t} oninput={(e) => write(k, e.currentTarget.value)}></textarea><button type="button" onclick={() => set('pins ' + i.id, allPins(i).filter((_, j) => j !== k))}>Remove</button></div>{/each}
    </div>
    {#if saying && !gone}<div class="say" id="answerbox"><Again {i} bare /></div>{/if}
    {#if option || (!i.options && !gone)}<footer>
      {#if option}<button type="button" class="good" aria-pressed={picked(i) === option} onclick={() => set('pick ' + i.id, picked(i) === option ? '' : option + '|' + i.print)}>{picked(i) === option ? `✓ Your choice: ${option}` : `Choose ${option}`}</button>
      {:else}{#if !saying}<button type="button" id="bad" onclick={bad}>{i.tick ? 'Not right' : 'Comment'}</button>{/if}{#if i.tick}<button type="button" id="fine" class="good" aria-pressed={ticked(i)} onclick={good}>{ticked(i) ? '✓ ' : ''}Looks good</button>{/if}{#if view.walk && saying}<button type="button" id="onward" onclick={() => step(1)}>Next</button>{/if}{/if}
    </footer>{/if}
  {/if}
</dialog>
