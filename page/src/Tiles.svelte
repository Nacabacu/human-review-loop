<script lang="ts">
  // Many pictures that want a yes: tap what is wrong, and the rest gets its yes at the end
  import { flushSync } from 'svelte';
  import { SvelteSet } from 'svelte/reactivity';
  import { fine, forget, isOpen, keep, onlyWrong, S, talked, ticked, wrong } from './answers.svelte.ts';
  import Comment from './Comment.svelte';
  import { face, front, type Item } from './model.ts';
  import Picture from './Picture.svelte';
  import { large, next, talking, view } from './view.svelte.ts';
  let { list, all }: { list: Item[]; all: Item[] } = $props();
  // a yes counts only for what was on the screen
  const seen = new SvelteSet<string>(); let took: string[] = $state([]);
  const watch = (id: string) => (e: HTMLElement) => { const w = new IntersectionObserver((E) => { if (E.some((x) => x.isIntersecting)) { seen.add(id); w.disconnect(); } }, { threshold: .6 }); w.observe(e); return () => w.disconnect(); };
  const changed = (i: Item) => !!(i.lost || i.said), open = $derived(all.filter((i) => i.tick && isOpen(i))), good = $derived(open.filter((i) => !changed(i) && seen.has(i.id))), first = $derived(open.filter(changed).length), unseen = $derived(open.length - good.length - first), said = $derived(all.filter(talked).length), mine = $derived(all.filter((i) => took.includes(i.id) && ticked(i)));
  // again on the same picture: the mark goes away, unless there are words. Those stay, and only their box closes
  const tap = (i: Item) => flushSync(() => { if (talking.has(i.id)) { talking.delete(i.id); if (onlyWrong(i)) forget(i); } else { talking.add(i.id); wrong(i); } });
  function yes() { took = [...took, ...good.map((i) => i.id)]; for (const i of good) S.v['ok ' + i.id] = i.print; keep(); }
  function undo() { for (const i of mine) delete S.v['ok ' + i.id]; took = []; keep(); }
  function walk() { const l = open.length ? open : all; view.walk = l.map((i) => i.id); large(l[0]!, front(l[0]!)); }
</script>
<p class="lead">Tap what is not right. The rest gets your yes at the end.</p>
<div class="chips"><button type="button" aria-pressed="true">Small pictures</button><button type="button" class="walk" onclick={walk}>One by one</button></div>
<div class="tiles">
  {#each list as i (i.id)}
    {const bad = $derived(talked(i))}
    <div class="slot" id="i-{i.id}" data-i={i.id}>
      <div class={['tile', { bad, isgood: !bad && (fine(i) || i.yes), here: view.here === i.id }]} {@attach watch(i.id)}>
        <button type="button" class="talk" aria-pressed={bad} aria-label="{i.name}{bad ? ', not right' : ''}" onclick={() => tap(i)}><Picture p={face(i)!} alt="" /><b>{bad ? 'Not right: ' : fine(i) || i.yes ? '✓ ' : ''}{i.name}</b>{#if changed(i)}<small>Changed</small>{/if}</button>
        <button type="button" class="zoom" aria-label="Show {i.name} large" onclick={() => large(i, front(i))}><i aria-hidden="true">⤢</i></button>
      </div>
      {#if talking.has(i.id)}<div class="wide"><h3>{i.name}</h3>{#if i.text}<p>{i.text}</p>{/if}<Comment {i} saying={true} /></div>{/if}
    </div>
  {/each}
</div>
<div class="bulk">
  {#if good.length}<button type="button" class="yesall" onclick={yes}>{good.length === 1 ? 'The last one looks good' : `${good.length} look good`}</button>{/if}
  {#if mine.length}<span role="status">{mine.length} marked as good. <button type="button" class="small" onclick={undo}>Undo</button></span>{/if}
  {#if said}<span>{said} with a comment</span>{/if}
  {#if unseen > 0}<span>{unseen} you have not scrolled to yet</span>{/if}
  {#if first}<span>{first} changed after your last review, so look at {first === 1 ? 'it' : 'them'} alone. <button type="button" class="small" onclick={next}>Next</button></span>{/if}
</div>
