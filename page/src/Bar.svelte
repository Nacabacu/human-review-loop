<script lang="ts">
  // Everything the person said, ready to be sent or copied
  import { answer, back, clear, copied, isCopied, isOpen, S, send, status } from './answers.svelte.ts';
  import { D, items, live } from './model.ts';
  import { next, open, talking, view } from './view.svelte.ts';
  let field: HTMLTextAreaElement, sure: HTMLDialogElement, no: HTMLButtonElement, note = $state(''), sending = $state(false);
  const a = $derived(answer()), waiting = $derived([...items.values()].some(isOpen)), direct = $derived(!!live && status.connected), sent = $derived(S.sent?.code === D.code ? S.sent : null);
  const hint = $derived.by(() => {
    if (note) return note;
    if (live && !direct) return 'The agent can\'t be reached. Your answers are safe in this browser: press Copy all and paste them into the chat.';
    if (!status.kept) return 'This browser does not save answers. Copy before you close the page.';
    if (a.n) return isCopied() ? 'Copied. Clear it once it is in the chat.' : a.n + (direct ? ' to send' : ' to copy');
    if (sent) return sent.heard ? 'Sent. Your agent is working on it, and this page will change.' : 'Saved in the project. Now write to your agent: I sent my review.';
    return live ? 'Nothing to send yet.' : 'Nothing to copy yet.';
  });
  const again = () => open(view.part, view.section, { stay: true });
  async function copy() {
    field.focus(); field.select(); let done = false;
    try { done = document.execCommand('copy'); } catch { /* the other way may work */ }
    try { await navigator.clipboard.writeText(field.value); done = true; } catch { /* the text is selected */ }
    if (done) { note = ''; copied(); } else note = 'The text is selected. Copy it now.';
  }
  async function give() { sending = true; if (await send()) { talking.clear(); again(); } sending = false; }
  function empty(yes: boolean) { sure.close(); if (!yes) return; note = ''; clear(); talking.clear(); again(); }
</script>
{#if status.newer}<div class="fresh" role="status"><span>The next round is ready.</span> <button type="button" onclick={() => location.reload()}>Show it</button></div>{/if}
<div class="bar">
  <p id="hint" role="status">{hint}</p>
  <textarea id="answer" readonly aria-label="All your answers, ready to {direct ? 'send' : 'copy'}" hidden={!a.n} value={a.text} bind:this={field}></textarea>
  <button id="next" type="button" hidden={!waiting} onclick={next}>Next open</button>
  <!-- one way at a time: Send while the agent can be reached, and Copy in every other case -->
  {#if direct}<button id="send" type="button" hidden={!a.n} disabled={sending} onclick={give}>{sending ? 'Sending' : 'Send'}</button>
  {:else}<button id="copy" type="button" hidden={!a.n} onclick={copy}>Copy all</button>{/if}
  <button id="clear" type="button" hidden={!a.n} onclick={() => { sure.showModal(); no.focus(); }}>Clear</button>
  <button id="back" type="button" hidden={!S.past.length || a.n > 0} onclick={() => { back(); again(); }}>Bring it back</button>
</div>
<dialog id="sure" aria-labelledby="sure-title" bind:this={sure}><h3 id="sure-title">Clear everything?</h3><p>{isCopied() ? '' : `You have not ${direct ? 'sent' : 'copied'} all of it yet. `}Your answers, ticks and comments are taken off the page. Bring it back returns them.</p><div><button type="button" value="" bind:this={no} onclick={() => empty(false)}>Keep it</button><button type="button" value="yes" onclick={() => empty(true)}>Clear</button></div></dialog>
