<script lang="ts">
  import Chips from './Chips.svelte';
  import End from './End.svelte';
  import Flow from './Flow.svelte';
  import { D, items, type Part, type Section } from './model.ts';
  import Rest from './Rest.svelte';
  import Rows from './Rows.svelte';
  import Thing from './Thing.svelte';
  import Tree from './Tree.svelte';
  import Words from './Words.svelte';
  import { canAsk, filter, filterOf, listNow, open, shown, treesNow, view } from './view.svelte.ts';
  let { part, s }: { part: Part; s: Section } = $props();
  const f = filterOf(s), first = !!s.refs, list = listNow(), trees = treesNow(), { yes, fold } = shown(s), foldable = yes.length && f.see === 'all' && !f.tag;
  const tags = [...new Set((s.trees || s.items).flatMap((x) => x.tags || []))], many = s.trees ? s.trees.length > 4 : s.items.length > 8;
  const see: ['all' | 'open' | 'said', string][] = [['all', 'All'], ...(canAsk(s) ? [['open', 'Not looked at'] as ['open', string]] : []), ['said', 'My comments']];
</script>
<h1>{part.name}</h1>
{#if first ? D.news : part.say}<p class="intro"><Words t={first ? D.news : part.say} /></p>{/if}
{#if part.sections.length > 1}<Chips list={part.sections.map((x) => [x.id, x.name])} now={s.id} pick={(k) => open(part, part.sections.find((x) => x.id === k))} />{/if}
{#if s.intro}<p class="intro"><Words t={s.intro} /></p>{/if}
{#if s.flow}<Flow {s} />{/if}
{#if s.trees && many}<input type="search" id="findtree" class="findtree" placeholder="Find a name in the trees" aria-label="Find a name in the trees" value={f.find || ''} oninput={(e) => { const at = e.currentTarget.selectionStart; filter(s, { find: e.currentTarget.value, with: '' }); (document.getElementById('findtree') as HTMLInputElement).setSelectionRange(at, at); }}>{/if}
{#if tags.length > 1 && !first}<Chips list={[['', 'Everything'], ...tags.map((t): [string, string] => [t, t])]} now={f.tag} pick={(tag) => filter(s, { tag })} />{/if}
{#if many}<Chips list={see} now={f.see} pick={(k) => filter(s, { see: k })} />{/if}
{#if s.trees}
  {#if many || f.with || f.tag}<p class="count">{trees.length} of {s.trees.length} trees{#if f.with}, all with {items.get(f.with)!.name} <button type="button" class="small" onclick={() => filter(s, { with: '' })}>Show all trees</button>{/if}</p>{/if}
  <div>{#each trees.slice(0, view.limit) as t (t.key)}<Tree {t} />{/each}</div>
  {#if view.limit < trees.length}<End by={6} />{/if}
{:else}
  {#key s.key}<Rest {list} />{/key}
  {#if foldable}<p class="count">{yes.length} approved by you and unchanged. <button type="button" class="small unfold" onclick={() => filter(s, { yes: !f.yes })}>{f.yes ? 'Fold away' : 'Show'}</button></p>{/if}
  {#if s.items.length > 8}<p class="count">{list.length ? `${list.length} of ${s.items.length}` : fold ? 'Nothing else here.' : 'Nothing here. Press All to see everything.'}</p>{/if}
  {#if s.cols}<Rows {s} list={list.slice(0, view.limit)} />
  {:else}<div class={s.layout === 'grid' ? 'grid' : ''}>{#each list.slice(0, view.limit) as i (i.id)}<Thing {i} />{/each}</div>{/if}
  {#if view.limit < list.length}<End by={30} />{/if}
{/if}
