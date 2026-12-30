<script lang="ts">
  // What a name in a text stands for, without leaving the place. Also for things that are no longer on the page
  import { codeOf, D, face, inWords, onPage, squeeze, thing } from './model.ts';
  import Picture from './Picture.svelte';
  import { closePeek, follow, view } from './view.svelte.ts';
  let box: HTMLDivElement, left = $state(0), top = $state(0);
  const x = $derived(view.peek ? thing(view.peek.id) : undefined), i = $derived(onPage(x) ? x : undefined), old = $derived(x && !onPage(x) ? x : undefined), p = $derived(i ? face(i) || i.chosen : old?.pic);
  $effect(() => {
    if (!view.peek) { if (box.matches(':popover-open')) box.hidePopover(); return; }
    box.showPopover(); const r = view.peek.at.getBoundingClientRect(), b = box.getBoundingClientRect(), below = r.bottom + 8;
    left = Math.max(12, Math.min(r.left, innerWidth - b.width - 12)); top = Math.max(12, below + b.height < innerHeight - 90 || r.top < b.height + 20 ? Math.min(below, innerHeight - b.height - 90) : r.top - b.height - 8);
    box.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
  });
  const closed = (e: ToggleEvent) => { if (e.newState !== 'closed') return; const at = view.peek?.at; closePeek(); if (at?.isConnected && (!document.activeElement || document.activeElement === document.body)) at.focus({ preventScroll: true }); };
  function go() { const to = i!, at = view.peek!.at; closePeek(); follow(to, at); }
</script>
{#snippet inside(t: unknown)}{#each inWords(t, x!.id) as w}{typeof w === 'string' ? w : w.i.name}{/each}{/snippet}
<div id="peek" popover="auto" role="dialog" aria-label={x ? x.name : 'What it is'} bind:this={box} style:left="{left}px" style:top="{top}px" ontoggle={closed}>
  {#if x}
    <p class="where"><b>{i ? codeOf(i) : x.id}</b> {i ? i.part.name : ['No longer on the page', old!.when].filter(Boolean).join('. ')}</p>
    <h3>{x.name}</h3>
    {#if x.later}<p class="later"><b>Changed later:</b> {@render inside(x.later)}</p>{/if}
    {#if i?.cells}<dl>{#each i.cells.slice(1) as c, n}{#if c}<div><dt>{i.section.cols![n + 1]}</dt><dd lang={i.section.colLangs?.[n + 1]}>{@render inside(c)}</dd></div>{/if}{/each}</dl>
    {:else if i?.text}<p>{squeeze(i.text, 220)}</p>{:else if i?.text2}<p lang={D.lang2}>{squeeze(i.text2, 220)}</p>
    {:else if old && (old.answer || old.text)}<dl>{#if old.answer}<div><dt>Your answer</dt><dd>{old.answer}</dd></div>{/if}{#if old.text}<div><dt>What became of it</dt><dd>{@render inside(old.text)}</dd></div>{/if}</dl>{/if}
    {#if p}<Picture {p} alt={x.name} />{/if}
    <div class="acts">{#if i}<button type="button" onclick={go}>Go there</button>{/if}<button type="button" class="close" onclick={() => box.hidePopover()}>Close</button></div>
  {/if}
</div>
