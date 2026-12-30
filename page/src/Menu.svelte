<script lang="ts">
  import Left from './Left.svelte';
  import { D, groups, items, squeeze, waits, type Item, type Part } from './model.ts';
  import { isPart, open, view, visit } from './view.svelte.ts';
  let text = $state(''); const q = $derived(text.trim().toLowerCase());
  const bare = (h?: string) => (h ? new DOMParser().parseFromString(h, 'text/html').body.textContent : ''); let index: [Item, string][] | null = null;
  const all = () => (index ??= [...items.values()].map((i) => [i, [i.id, i.name, i.name2, i.text, i.text2, bare(i.html), i.why, ...(i.facts || []).flat(), ...(i.colors || []).flat(), ...(i.cells || []), ...(i.tags || []), ...Object.values(i.options || {}).map((o) => o.text)].join(' ').toLowerCase()]));
  const title = (i: Item) => String(i.cells ? i.cells[0] : i.name).toLowerCase().includes(q) || i.id.toLowerCase() === q;
  const hits = $derived(q ? all().filter(([, t]) => t.includes(q)).map(([i]) => i).sort((a, b) => +title(b) - +title(a)) : []);
</script>
{#snippet entry(p: Part | null)}<button type="button" class="go" aria-current={isPart(p) ? 'page' : null} onclick={() => open(p)}>{p ? p.name : 'Start'}{#if p && waits(p)}<Left {p} />{/if}</button>{/snippet}
<nav class={{ open: view.menu }} aria-label="Parts">
  <button id="burger" type="button" aria-expanded={view.menu} aria-controls="menu" onclick={() => (view.menu = !view.menu)}><b id="where">{view.part ? view.part.name : 'Start'}</b><span>Menu</span></button>
  <div id="menu">
    <input id="find" type="search" placeholder="Search everything" aria-label="Search everything" bind:value={text}>
    <div id="found" aria-live="polite">
      {#each hits.slice(0, 40) as i (i.id)}<button type="button" onclick={() => visit(i)}>{squeeze(i.cells ? String(i.cells[0]) : i.name, 70)}<small>{i.part.name}{i.part.sections.length > 1 ? ', ' + i.section.name : ''}</small></button>{/each}
      {#if q}<p>{hits.length > 40 ? hits.length + ' found, here are 40.' : hits.length ? '' : 'Nothing found'}</p>{/if}
    </div>
    <div id="parts" hidden={!!q}>{@render entry(null)}{#each groups as g}<h2>{g}</h2>{#each D.parts.filter((p) => p.group === g) as p}{@render entry(p)}{/each}{/each}</div>
  </div>
</nav>
