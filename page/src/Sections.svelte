<script lang="ts">
  // Many sections in one line: a button that opens the list, and one step back or on
  let { list, now, pick, what = 'section', steps = true }: { list: { k: string; name: string; note?: string }[]; now: string; pick: (k: string) => void; what?: string; steps?: boolean } = $props();
  let box: HTMLDivElement, button: HTMLButtonElement, out = $state(false), q = $state(''), left = $state(0), top = $state(0), width = $state(320);
  const at = $derived(list.findIndex((x) => x.k === now)), hits = $derived(list.filter((x) => x.name.toLowerCase().includes(q.trim().toLowerCase())));
  function toggled(e: ToggleEvent) {
    out = e.newState === 'open'; if (!out) { q = ''; return; }
    const r = button.getBoundingClientRect(); width = Math.max(r.width, Math.min(320, innerWidth - 24)); left = Math.max(12, Math.min(r.left, innerWidth - width - 12)); top = r.bottom + 6;
    (box.querySelector<HTMLElement>('input') || box.querySelector<HTMLElement>('button'))?.focus({ preventScroll: true }); box.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
  }
  const id = 'list-' + what;
</script>
<div class="sections">
  {#if steps}<button type="button" class="step" aria-label="The {what} before" disabled={at < 1} onclick={() => pick(list[at - 1]!.k)}>‹</button>{/if}
  <button type="button" class="which-one" popovertarget={id} aria-expanded={out} bind:this={button}><b>{list[at]?.name}</b> <span>{at + 1} of {list.length}</span></button>
  {#if steps}<button type="button" class="step" aria-label="The next {what}" disabled={at >= list.length - 1} onclick={() => pick(list[at + 1]!.k)}>›</button>{/if}
  <div {id} class="picklist" popover="auto" bind:this={box} ontoggle={toggled} style:left="{left}px" style:top="{top}px" style:width="{width}px" style:max-height="calc(100dvh - {top + 84}px)">
    {#if list.length > 9}<input type="search" placeholder="Find a {what}" aria-label="Find a {what}" bind:value={q}>{/if}
    {#each hits as x (x.k)}<button type="button" aria-current={x.k === now ? 'true' : null} onclick={() => { box.hidePopover(); pick(x.k); }}><span>{x.name}</span>{#if x.note}<small>{x.note}</small>{/if}</button>{:else}<p>Nothing found</p>{/each}
  </div>
</div>
