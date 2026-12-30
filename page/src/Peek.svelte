<script lang="ts">
  // What a code in a text stands for, without leaving the place
  import { codeOf, D, face, inWords, items, squeeze } from './model.ts';
  import Picture from './Picture.svelte';
  import { closePeek, view, visit } from './view.svelte.ts';
  let box: HTMLDivElement, left = $state(0), top = $state(0);
  const i = $derived(view.peek ? items.get(view.peek.id) : undefined), p = $derived(i && face(i));
  $effect(() => {
    if (!view.peek) { if (box.matches(':popover-open')) box.hidePopover(); return; }
    box.showPopover(); const r = view.peek.at.getBoundingClientRect(), b = box.getBoundingClientRect(), below = r.bottom + 8;
    left = Math.max(12, Math.min(r.left, innerWidth - b.width - 12)); top = below + b.height < innerHeight - 90 || r.top < b.height + 20 ? below : r.top - b.height - 8;
    box.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
  });
  const closed = (e: ToggleEvent) => { if (e.newState === 'closed') closePeek(); };
  function go() { const to = i; closePeek(); visit(to); }
</script>
<div id="peek" popover="auto" role="dialog" aria-label={i ? i.name : 'What it is'} bind:this={box} style:left="{left}px" style:top="{top}px" ontoggle={closed}>
  {#if i}
    <p class="where"><b>{codeOf(i)}</b> {i.part.name}</p>
    <h3>{i.name}</h3>
    {#if p}<Picture {p} alt={i.name} />{/if}
    {#if i.cells}<dl>{#each i.cells.slice(1) as c, n}{#if c}<div><dt>{i.section.cols![n + 1]}</dt><dd lang={i.section.colLangs?.[n + 1]}>{#each inWords(c, i.id) as w}{#if typeof w === 'string'}{w}{:else}<b>{w.code}</b> {w.i.name}{/if}{/each}</dd></div>{/if}{/each}</dl>{:else if i.text}<p>{squeeze(i.text, 220)}</p>{:else if i.text2}<p lang={D.lang2}>{squeeze(i.text2, 220)}</p>{/if}
    <div class="acts"><button type="button" onclick={go}>Go there</button></div>
  {/if}
</div>
