<script lang="ts">
  import { isOpen } from './answers.svelte.ts';
  import Chips from './Chips.svelte';
  import End from './End.svelte';
  import Flow from './Flow.svelte';
  import { forTiles, items, type Part, type Section } from './model.ts';
  import Rest from './Rest.svelte';
  import Rows from './Rows.svelte';
  import Sections from './Sections.svelte';
  import Thing from './Thing.svelte';
  import Tiles from './Tiles.svelte';
  import Tree from './Tree.svelte';
  import Way from './Way.svelte';
  import Words from './Words.svelte';
  import { canAsk, filter, filterOf, listNow, open, shown, treesNow, view } from './view.svelte.ts';
  let { part, s }: { part: Part; s: Section } = $props();
  const f = filterOf(s), first = !!s.refs, list = listNow(), trees = treesNow(), { yes, fold } = shown(s), foldable = yes.length && yes.length < s.items.length && f.see === 'all' && !f.tag;
  const tags = [...new Set((s.trees || s.items).flatMap((x) => x.tags || []))], many = s.trees ? s.trees.length > 4 : s.items.length > 8, tiles = forTiles(s);
  const see: ['all' | 'open' | 'said', string][] = [['all', 'All'], ...(canAsk(s) ? [['open', 'Not looked at'] as ['open', string]] : []), ['said', 'My comments']];
  // on a phone a map is too small to read, or too large to see. There it is a list from top to bottom
  const phone = matchMedia('(max-width:860px)'); let narrow = $state(phone.matches); $effect(() => { const f = () => { narrow = phone.matches; }; phone.addEventListener('change', f); return () => phone.removeEventListener('change', f); });
  const note = (x: Section) => { const n = x.items.filter(isOpen).length; return x.items.length + (n ? `, ${n} left` : ''); }, go = (k: string) => open(part, part.sections.find((x) => x.id === k));
</script>
<h1>{part.name}</h1>
{#if part.say}<p class="intro"><Words t={part.say} /></p>{/if}
{#if part.sections.length > 6}<Sections list={part.sections.map((x) => ({ k: x.id, name: x.name, note: note(x) }))} now={s.id} pick={go} />
{:else if part.sections.length > 1}<Chips list={part.sections.map((x) => [x.id, x.name])} now={s.id} pick={go} />{/if}
{#if s.intro}<p class="intro"><Words t={s.intro} /></p>{/if}
{#if s.flow && !narrow}<Flow {s} />{/if}
{#if s.trees && many}<input type="search" id="findtree" class="findtree" placeholder="Find a name in the trees" aria-label="Find a name in the trees" value={f.find || ''} oninput={(e) => { const at = e.currentTarget.selectionStart; filter(s, { find: e.currentTarget.value, with: '' }); (document.getElementById('findtree') as HTMLInputElement).setSelectionRange(at, at); }}>{/if}
{#if tags.length > 6 && !first}<Sections what="word" steps={false} list={[{ k: '', name: 'Everything' }, ...tags.map((t) => ({ k: t, name: t }))]} now={f.tag} pick={(tag) => filter(s, { tag })} />
{:else if tags.length > 1 && !first}<Chips list={[['', 'Everything'], ...tags.map((t): [string, string] => [t, t])]} now={f.tag} pick={(tag) => filter(s, { tag })} />{/if}
{#if many && !tiles && !(s.flow && narrow)}<Chips list={see} now={f.see} pick={(k) => filter(s, { see: k })} />{/if}
{#if s.trees}
  {#if many || f.with || f.tag}<p class="count">{trees.length} of {s.trees.length} trees{#if f.with}, all with {items.get(f.with)!.name} <button type="button" class="small" onclick={() => filter(s, { with: '' })}>Show all trees</button>{/if}</p>{/if}
  <div>{#each trees.slice(0, view.limit) as t (t.key)}<Tree {t} />{/each}</div>
  {#if view.limit < trees.length}<End by={6} />{/if}
{:else if s.flow && narrow}<Way {s} />
{:else}
  {#key s.key}<Rest {list} />{/key}
  {#if foldable}<p class="count">{yes.length} {yes.some((i) => i.settled) ? 'fine' : 'approved by you'} and unchanged. <button type="button" class="small unfold" onclick={() => filter(s, { yes: !f.yes })}>{f.yes ? 'Fold away' : 'Show'}</button></p>{/if}
  {#if s.items.length > 8 && !tiles && list.length < s.items.length}<p class="count">{list.length ? `${list.length} of ${s.items.length}` : fold ? 'Nothing else here.' : 'Nothing here. Press All to see everything.'}</p>{/if}
  {#if s.cols}<Rows {s} list={list.slice(0, view.limit)} all={list} />
  {:else if tiles}<Tiles list={list.slice(0, view.limit)} all={list} />
  {:else}<div class={s.layout === 'grid' ? 'grid' : ''}>{#each list.slice(0, view.limit) as i (i.id)}<Thing {i} />{/each}</div>{/if}
  {#if view.limit < list.length}<End by={30} />{/if}
{/if}
