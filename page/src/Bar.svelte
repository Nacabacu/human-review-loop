<script lang="ts">
  // How much is left, Next, and one way to give the answers. All of them can be read before
  import { tick } from 'svelte';
  import { answer, back, canUndo, clear, copied, isCopied, isOpen, mine, pasted, S, send, set, status, takeAway } from './answers.svelte.ts';
  import { asks, D, face, items, live } from './model.ts';
  import Picture from './Picture.svelte';
  import { next, open, skipped, talking, view, visit } from './view.svelte.ts';
  let field: HTMLTextAreaElement, sheet: HTMLDialogElement, text: HTMLDetailsElement, sure: HTMLDialogElement, no: HTMLButtonElement, note = $state(''), sending = $state(false);
  const all = [...items.values()].filter(asks), a = $derived(answer()), waiting = $derived(all.filter(isOpen)), n = $derived(waiting.length), direct = $derived(!!live && status.connected), sent = $derived(S.sent?.code === D.code ? S.sent : null), unheard = $derived(!!sent && !sent.pasted && !sent.heard), over = $derived(n > 0 && !view.step && waiting.every((i) => skipped.has(i.id)));
  // beside the sheet, pressed and let go there. Its own edges and the gaps in it are the sheet, though the browser names the same element for both
  let from = false; const outside = (e: MouseEvent) => { const r = sheet.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };
  const many = (k: number) => `${k} answer${k === 1 ? '' : 's'}`, list = $derived(mine());
  const main = $derived(over ? `That was all. You skipped ${n}` : n ? `${n} left` : all.length ? '✓ All done' : a.n ? many(a.n) : 'Comment on anything');
  const hint = $derived.by(() => {
    if (note) return note;
    if (live && !direct) return 'The agent can\'t be reached. Your answers are safe in this browser: press Copy and paste them into the chat.';
    if (!status.kept) return `This browser does not save answers. ${direct ? 'Send' : 'Copy'} them before you close the page.`;
    if (a.n) return isCopied() ? 'Copied. Paste it into the chat.' : unheard ? 'What you sent before is saved. Your agent is busy and reads it at its next step.' : '';
    if (sent) return sent.pasted ? 'Given to your agent in the chat.' : sent.heard ? 'Sent. Your agent is working on it, and says here when the next round is ready.' : 'Saved in the project. Your agent is busy or not there. It reads this at its next step. To be sure, write to it: I sent my review.';
    return `Nothing to ${direct ? 'send' : 'copy'} yet`;
  });
  $effect(() => { if (!a.n && sheet.open) sheet.close(); });
  const again = () => open(view.part, view.section, { stay: true });
  async function copy() {
    let done = false; try { await navigator.clipboard.writeText(a.text); done = true; } catch { /* the old way needs a field that can be seen */ }
    if (!done) { if (!sheet.open) sheet.showModal(); text.open = true; await tick(); field.focus(); field.select(); try { done = document.execCommand('copy'); } catch { /* the text is selected */ } }
    if (done) { note = ''; copied(); } else note = 'The text is selected. Copy it now.';
  }
  async function give() { sending = true; if (await send()) { talking.clear(); sheet.close(); again(); } sending = false; }
  function given() { note = ''; pasted(); talking.clear(); sheet.close(); again(); }
  function empty(yes: boolean) { sure.close(); if (!yes) return; if (isCopied()) return given(); note = ''; clear(); talking.clear(); sheet.close(); again(); }
</script>
{#snippet way(top: boolean)}
  <!-- one way at a time: Send while the agent can be reached, and Copy in every other case -->
  {#if direct}<button id={top ? 'send' : null} type="button" class="main" disabled={sending} onclick={give}>{sending ? 'Sending' : `Send ${a.n}`}</button>
  {:else if isCopied()}<button id={top ? 'pasted' : null} type="button" class="main" onclick={given}>I pasted it</button>
  {:else}<button id={top ? 'copy' : null} type="button" class="main" onclick={copy}>Copy {a.n}</button>{/if}
{/snippet}
{#if status.newer}<div class="fresh" role="status"><span>{status.newer > D.round ? `Round ${status.newer} is ready.` : 'There is a newer version of this page.'}{a.n ? ` Your ${many(a.n)} stay${a.n === 1 ? 's' : ''}.` : ''}</span> <button type="button" onclick={() => location.reload()}>Show it</button></div>{/if}
<div class="bar">
  {#if all.length}<div class="done" role="progressbar" aria-label="Answered" aria-valuemin="0" aria-valuemax={all.length} aria-valuenow={all.length - n}><i style:width="{(all.length - n) / all.length * 100}%"></i></div>{/if}
  <div class="row">
    <div class="how"><b id="left">{main}</b><span id="hint" role="status">{hint}</span>
      {#if a.n}<button type="button" id="mine" onclick={() => sheet.showModal()}>See my {many(a.n)}</button>{/if}
      {#if canUndo() && !a.n}<button type="button" id="back" onclick={() => { back(); again(); }}>{S.undo === 'pasted' ? 'Not pasted yet? Bring it back' : 'Bring it back'}</button>{/if}
    </div>
    {#if n}<button id="next" type="button" class={{ main: !a.n }} onclick={next}>{over ? 'Show them' : 'Next'}</button>{/if}
    {#if a.n}{@render way(true)}{/if}
  </div>
</div>
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog id="sheet" aria-labelledby="sheet-title" bind:this={sheet} onpointerdown={(e) => { from = outside(e); }} onclick={(e) => { if (from && outside(e)) sheet.close(); }}>
  <header><h2 id="sheet-title">Your {many(a.n)}</h2><button type="button" onclick={() => sheet.close()}>Close</button></header>
  {#each list as { i, t } (i.id)}{const p = $derived(face(i))}
    <div class="mine">{#if p?.src}<Picture {p} alt="" />{:else}<i class="nopic">{i.options ? '?' : 'Aa'}</i>{/if}<div><b>{i.name}</b><p>{t}</p><button type="button" onclick={() => { sheet.close(); visit(i); }}>Go there</button><button type="button" onclick={() => { talking.delete(i.id); takeAway(i); }}>Take away</button></div></div>
  {/each}
  {#if (S.v.any || '').trim()}<div class="mine"><i class="nopic">Aa</i><div><b>Anything else</b><p>{S.v.any}</p><button type="button" onclick={() => { sheet.close(); open(null); document.getElementById('any')?.focus(); }}>Go there</button><button type="button" onclick={() => set('any')}>Take away</button></div></div>{/if}
  {#if a.n}{@render way(false)}{/if}
  <details bind:this={text}><summary>As text</summary><textarea id="answer" readonly aria-label="All your answers as text" value={a.text} bind:this={field}></textarea>{#if direct}<button type="button" onclick={copy}>Copy as text</button>{/if}</details>
  <button id="clear" type="button" onclick={() => { sure.showModal(); no.focus(); }}>Take all away</button>
</dialog>
<dialog id="sure" aria-labelledby="sure-title" bind:this={sure}><h3 id="sure-title">Take all your answers away?</h3><p>{isCopied() ? 'You copied them, so they count as given, and their ticks stay.' : `You have not ${direct ? 'sent' : 'copied'} them yet.`} Bring it back returns them.</p><div><button type="button" value="" bind:this={no} onclick={() => empty(false)}>Keep them</button><button type="button" value="yes" onclick={() => empty(true)}>Take away</button></div></dialog>
