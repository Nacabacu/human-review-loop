<script lang="ts">
  // First what the person has to do, each thing counted once. Everything to look up is folded below
  import { isOpen, left } from './answers.svelte.ts';
  import { face, items, shelves, squeeze, turnOf, turns, type Item, type Part } from './model.ts';
  import Picture from './Picture.svelte';
  import { found, isPart, open, view } from './view.svelte.ts';
  const q = $derived(view.find.trim().toLowerCase()), waiting = $derived(turns.reduce((n, p) => n + left(p), 0));
  // a part of questions only is not on a shelf: its things stand under Questions
  const at = $derived(view.part && !view.part.turn && !shelves.some((g) => g.parts.some(isPart)) ? view.section!.items.map((i) => turnOf.get(i.id)?.part).find(Boolean) : view.part);
  let pulled: Record<string, boolean> = $state({}); const isOut = (g: { name: string; parts: Part[] }) => pulled[g.name] ?? (!turns.length || g.parts.some(isPart));
  const bare = (h?: string) => (h ? new DOMParser().parseFromString(h, 'text/html').body.textContent : ''); let index: [Item, string][] | null = null;
  const all = () => (index ??= [...items.values()].map((i) => [i, [i.id, i.name, i.name2, i.text, i.text2, bare(i.html), i.why, ...(i.facts || []).flat(), ...(i.colors || []).flat(), ...(i.cells || []), ...(i.tags || []), ...Object.values(i.options || {}).map((o) => o.text)].join(' ').toLowerCase()]));
  const called = (i: Item) => String(i.cells ? i.cells[0] : i.name), title = (i: Item) => called(i).toLowerCase().includes(q) || i.id.toLowerCase() === q;
  const hits = $derived(q ? all().filter(([, t]) => t.includes(q)).map(([i]) => i).sort((a, b) => +title(b) - +title(a)) : []), pictured = $derived(hits.slice(0, 40).some((i) => face(i)?.src));
  const around = (t: string) => { const n = t.toLowerCase().indexOf(q); return n < 0 ? [t, '', ''] : [t.slice(0, n), t.slice(n, n + q.length), t.slice(n + q.length)]; };
</script>
{#snippet entry(p: Part | null)}<button type="button" class="go" aria-current={(p ? at?.id === p.id : !view.part) ? 'page' : null} onclick={() => open(p)}>{p ? p.name : 'Start'}{#if p?.turn}{' '}{const n = $derived(left(p))}<em class="left" aria-label={n ? n + ' left' : 'all done'}>{n || '✓ done'}</em>{/if}</button>{/snippet}
<nav class={{ open: view.menu }} aria-label="Parts">
  <button id="burger" type="button" aria-expanded={view.menu} aria-controls="menu" onclick={() => (view.menu = !view.menu)}><b id="where">{at ? at.name : 'Start'}</b><span>{view.menu ? 'Close' : 'Menu'}</span></button>
  <div id="menu">
    <input id="find" type="search" placeholder="Search everything" aria-label="Search everything" bind:value={view.find}>
    <div id="found" class={{ pictured }} aria-live="polite">
      {#each hits.slice(0, 40) as i (i.id)}
        {const [a, b, c] = $derived(around(squeeze(called(i), 70)))}{const p = $derived(face(i))}
        <button type="button" onclick={() => found(i)}>{#if p?.src}<Picture {p} alt="" />{:else if pictured}<i class="nopic">{i.options ? '?' : 'Aa'}</i>{/if}<span>{a}<mark>{b}</mark>{c}<small>{i.part.name}{i.part.sections.length > 1 ? ', ' + i.section.name : ''}{isOpen(i) ? '. Waits for you' : ''}</small></span></button>
      {/each}
      {#if q}<p>{hits.length > 40 ? hits.length + ' found, here are 40.' : hits.length ? '' : 'Nothing found'}</p>{/if}
    </div>
    <div id="parts" hidden={!!q}>
      {@render entry(null)}
      {#if turns.length}<h2>Your turn{waiting ? `, ${waiting} left` : ': all done'}</h2>{#each turns as p}{@render entry(p)}{/each}{/if}
      {#each shelves as g}
        {#if turns.length}<button type="button" class="shelf" aria-expanded={isOut(g)} onclick={() => (pulled[g.name] = !isOut(g))}><span>{g.name}{#if !isOut(g)}{' '}<small>{g.parts.map((p) => p.name).join(', ')}</small>{/if}</span></button>{:else}<h2>{g.name}</h2>{/if}
        {#if isOut(g)}{#each g.parts as p}{@render entry(p)}{/each}{/if}
      {/each}
    </div>
  </div>
</nav>
