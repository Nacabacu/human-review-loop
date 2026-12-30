<script lang="ts">
  // One column for each generation, lines from parents to children, and the chosen one in full beside them
  import { fine, isOpen, keep, S, talked } from './answers.svelte.ts';
  import { D, face, generation, items, line, parents, shape, type Item, type Tree } from './model.ts';
  import Picture from './Picture.svelte';
  import Thing from './Thing.svelte';
  import { choose, treeItems, view } from './view.svelte.ts';
  let { t }: { t: Tree } = $props();
  const all = treeItems(t), main = items.get(t.of)!, low = Math.min(...t.all.map(generation)), names = t.home.gens || [], count = Math.max(names.length, ...t.all.map((id) => generation(id) - low + 1));
  const nameOf = (g: number) => names[g] || 'Generation ' + (g + 1), cols = Array.from({ length: count }, (_, g) => all.filter((i) => generation(i.id) - low === g)), mid = generation(t.of) - low;
  const twice = (i: Item) => all.some((k) => (k.from || []).filter((x) => x === i.id).length > 1);
  const first = all.find(isOpen) || main; if (!view.chosen[t.key]) view.chosen[t.key] = first.id;
  const now = $derived(items.get(view.chosen[t.key] || first.id)!), lit = $derived(line(now.id)), rest = $derived(all.filter((i) => i.tick && isOpen(i)));
  let gens: HTMLElement, side: HTMLElement, lines = $state<{ d: string; a: string; b: string }[]>([]);

  const middle = (id: string) => { const n = gens.querySelector(`[data-m="${CSS.escape(id)}"]`)!; return (n.querySelector('.pic') || n).getBoundingClientRect(); };
  function draw() {
    const o = gens.getBoundingClientRect(); if (!o.width) return;
    lines = all.flatMap((i) => parents(i.id).filter((f) => t.all.includes(f)).map((f) => {
      const a = middle(f), b = middle(i.id), x = a.right - o.left, X = b.left - o.left, y = a.top + a.height / 2 - o.top, Y = b.top + b.height / 2 - o.top, h = (x + X) / 2; return { d: `M${x} ${y}C${h} ${y} ${h} ${Y} ${X} ${Y}`, a: f, b: i.id };
    }));
  }
  $effect(() => { draw(); const r = new ResizeObserver(draw); r.observe(gens); return () => r.disconnect(); });
  const isLit = (l: { a: string; b: string }) => lit.has(l.a) && lit.has(l.b), sorted = $derived([...lines].sort((a, b) => +isLit(a) - +isLit(b)));
  function pick(i: Item) { choose(t, i); if (side.offsetTop > gens.offsetTop + 40) side.scrollIntoView({ block: 'nearest' }); }
  function allGood() { for (const i of rest) S.v['ok ' + i.id] = i.print; keep(); }
</script>
<!-- svelte-ignore a11y_no_static_element_interactions -->
<section class="tree" data-t={t.key} data-of={t.of} onpointerdown={() => (view.lastTree = t.key)}>
  <header><h2>{main.name}{#if main.name2}<span lang={D.lang2}>{main.name2}</span>{/if}</h2><button type="button" class="whole" hidden={rest.length < 2} onclick={allGood}>All {rest.length} look good</button></header>
  <div class="treebody">
    <div class="gens" bind:this={gens} style:grid-template-columns={cols.map((_, g) => (g === mid && count > 1 ? 'minmax(0,1.4fr)' : 'minmax(0,1fr)')).join(' ')}>
      <svg>{#each sorted as l (l.a + ' ' + l.b)}<path class={{ lit: isLit(l) }} d={l.d} />{/each}</svg>
      {#each cols as here, g}
        <div class="gen"><h3>{nameOf(g)}</h3>
          <div class="members {here.length > 3 ? 'n' + Math.min(here.length, 5) : ''}">
            {#each here as i (i.id)}
              {const p = $derived(face(i))}
              <button type="button" class={['node', { empty: !p, main: i.id === t.of && count > 1, isgood: fine(i), issaid: talked(i), here: view.here === i.id && view.lastTree === t.key }]} data-m={i.id} aria-pressed={now.id === i.id} style:--shape={p ? shape(p).toFixed(3) : null} onclick={() => pick(i)}
                >{#if p}<Picture {p} alt="" />{/if}<b>{i.name}{twice(i) ? ' × 2' : ''}</b>{#if i.name2}<span lang={D.lang2}>{i.name2}</span>{/if}{#if i.tag}<small>{i.tag}</small>{/if}</button>
            {/each}
            {#if t.note && g === count - 1}<p class="note">{t.note}</p>{/if}
          </div>
        </div>
      {/each}
    </div>
    <div class="chosen" bind:this={side}>{#key now.id}<Thing i={now} which={nameOf(generation(now.id) - low)} />{/key}</div>
  </div>
</section>
