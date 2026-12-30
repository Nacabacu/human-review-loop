<script lang="ts">
  // Texts on the screen where they stand, one after the other: tap a place, or go on to the next text
  import Actions from './Actions.svelte';
  import { fine, fixes, isOld, isOpen, keep, S, sent, talked } from './answers.svelte.ts';
  import Cell from './Cell.svelte';
  import Comment from './Comment.svelte';
  import Earlier from './Earlier.svelte';
  import Marked from './Marked.svelte';
  import { fineNow, isText, type Item, type Pic, type Section } from './model.ts';
  import News from './News.svelte';
  import { goIn, talking, view } from './view.svelte.ts';
  // all: every text of this section that stands on a screen, in order. bare: the text of a cell without its number
  let { s, h, p, n, texts, all, saying, bare }: { s: Section; h: Item; p: Pic; n: number; texts: { i: Item; no: number }[]; all: Item[]; saying: (i: Item) => boolean; bare: (i: Item, c: unknown) => unknown } = $props();
  // svelte-ignore state_referenced_locally
  let at = $state((texts.find((t) => isOpen(t.i)) || texts[0]!).i.id), fixing = $state(false);
  // goes to the text that was asked for once. When more texts are added later, the person stays where they are
  let went = ''; $effect(() => { if (!view.show) went = ''; else if (view.show !== went && texts.some((t) => t.i.id === view.show)) { at = went = view.show; fixing = false; } });
  const i = $derived((texts.find((t) => t.i.id === at) || texts[0]!).i), k = $derived(all.indexOf(i)), pick = (id: string) => { at = id; fixing = false; };
  const rest = $derived(texts.map((t) => t.i).filter((x) => x.tick && isOpen(x) && x !== i)), go = (d: number) => { const x = all[k + d]; if (!x) return; if (texts.some((t) => t.i === x)) pick(x.id); else goIn(x); };
  function good() { for (const x of rest) S.v['ok ' + x.id] = x.print; keep(); }
</script>
<div class="screen">
  <Marked i={h} {p} {n} {texts} lit={i.id} show={pick} />
  {#key i.id}
    <div class={['panel', { isgood: fine(i) || i.yes, issaid: talked(i), here: view.here === i.id }]} id="i-{i.id}" data-i={i.id}>
      {#if view.step?.id === i.id}<p class="stepped">{view.step.text}</p>{/if}
      <p class="textno"><b class="num">{texts.find((t) => t.i === i)!.no}</b>Text {k + 1} of {all.length}{i.yes ? '. ✓ ' + fineNow(i) : ''}</p>
      {#each i.cells! as c, n}{#if String(c ?? '').trim()}<div class={isText(s, n) ? 'words' : 'key'} lang={s.colLangs?.[n]}><Cell {i} {n} {s} {fixing} t={n ? c : bare(i, c)} /></div>{/if}{/each}
      <News {i} />
      {#if sent(i)}<p class="sent"><b>Sent.</b> {sent(i)}</p>{/if}
      <Actions {i} saying={saying(i)} inRow><button type="button" class="correct" aria-pressed={fixing} onclick={() => (fixing = !fixing)}>{fixing ? 'Done' : fixes(i).length ? 'Correct again' : 'Correct it'}</button></Actions>
      {#if saying(i) || isOld(i)}<Comment {i} saying={saying(i)} bare />{/if}
      <Earlier {i} />
      <div class="onward"><button type="button" aria-label="The text before" disabled={k < 1} onclick={() => go(-1)}>‹</button><button type="button" class="nexttext" disabled={k >= all.length - 1} onclick={() => go(1)}>Next text</button></div>
      {#if rest.length > 1}<button type="button" class="yesall" onclick={good}>The other {rest.length} texts here look good</button>{/if}
    </div>
  {/key}
</div>
