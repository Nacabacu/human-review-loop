<script lang="ts">
  // What waits for the person, in one look, and one button that begins
  import { isOpen, left, S, set } from './answers.svelte.ts';
  import { D, items, itemsOf, live, shelves, squeeze, turns, type Part } from './model.ts';
  import { follow, next, open } from './view.svelte.ts';
  import Words from './Words.svelte';
  const how = live ? 'Comment on anything, then press Send. Your agent gets all of it at once.' : 'Comment on anything, then press Copy and paste it into the chat.';
  const waiting = $derived(turns.reduce((n, p) => n + left(p), 0)), touched = $derived(turns.some((p) => left(p) < itemsOf(p).length)), again = D.round > 1, s = (n: number) => (n === 1 ? '' : 's');
  const told = turns.flatMap((p) => itemsOf(p).filter((i) => i.said).map((i) => ({ i, p }))), bad = told.filter(({ i }) => i.said!.at(-1)!.no || !i.said!.at(-1)!.did), undone = bad.length, front = bad.every(({ p }) => p.turn === 'done');
  const what = (p: Part, n: number) => ({ questions: `question${s(n)} only you can answer`, done: `thing${s(n)} you asked for`, changed: `thing${s(n)} ${asked(p) ? `that ${n === 1 ? 'was' : 'were'} fine` : 'you had approved'}, and ${n === 1 ? 'it has' : 'they have'} changed`, new: `new thing${s(n)} to look at` })[p.turn!];
  const fine = D.settled || [], asked = (p: Part) => itemsOf(p).some((i) => i.lost?.asked);
  const names = (p: Part) => { const l = p.sections.length > 1 ? p.sections.map((x) => x.name) : (left(p) ? itemsOf(p).filter(isOpen) : itemsOf(p)).map((i) => squeeze(i.name, 40)); return l.length > 3 ? `${l.slice(0, 2).join(', ')} and ${l.length - 2} more` : l.join(', '); };
  const state = $derived(again ? (undone ? `I could not do ${undone} of the things you asked for.${front ? (undone === 1 ? ' It comes first.' : ' They come first.') : ''}` : fine.length || told.length ? 'What you asked for is done.' : 'Your last review is worked in.') : '');
</script>
<h1>{again ? `${D.project}: round ${D.round}` : D.title}</h1>
<p class="intro lead">{state ? state + ' ' : ''}{#if again}{waiting ? `${waiting} thing${s(waiting)} wait${waiting === 1 ? 's' : ''} for you.` : 'Nothing is left for you to look at.'}{:else}<Words t={D.intro || how} />{/if}</p>
{#if turns.length}
  <div class="wait">
    {#each turns as p}{const n = $derived(left(p))}<button type="button" class={{ finished: !n }} onclick={() => open(p)}><b>{n || '✓'}</b><span>{what(p, n || itemsOf(p).length)}<small>{names(p)}</small></span><i aria-hidden="true">›</i></button>{/each}
  </div>
  {#if waiting}<button type="button" class="begin" onclick={() => next()}>{touched ? 'Go on' : left(turns[0]!) && turns[0]!.turn === 'questions' ? `Start with the question${s(left(turns[0]!))}` : 'Start'}</button>{/if}
{/if}
{#if fine.length}
  <details class="settled"><summary>{fine.length} done as you asked. Nothing to do here</summary>
    <ul>{#each fine as f}<li><b>{f.name}</b><dl><div><dt>You said</dt><dd><Words t={f.said} of={f.of} own /></dd></div><div><dt>I did</dt><dd><Words t={f.did} of={f.of} /></dd></div></dl>
      {#if f.id || f.see}<div class="exits">{#each [...(f.see || []), ...(f.id ? [f.id] : [])] as id}<button type="button" onclick={(e) => follow(items.get(id)!, e.currentTarget, 'the start')}>{id === f.id ? 'Not right?' : `See ${items.get(id)!.name}`}</button>{/each}</div>{/if}</li>{/each}</ul>
    {#if fine.some((f) => !f.id)}<p class="intro">Is something here not right? Write it below, under “Anything else”.</p>{/if}
  </details>
{/if}
{#if D.unchecked}<p class="intro">Not checked: <Words t={D.unchecked} /></p>{/if}
{#if turns.length}<h2 class="up">Look something up</h2>{/if}
{#each shelves as g}
  {#if !turns.length}<h2>{g.name}</h2>{/if}
  <div class="start">{#each g.parts as p}<button type="button" onclick={() => open(p)}><b>{p.name}</b><span>{p.say}</span></button>{/each}</div>
{/each}
{#if D.leftOut}<h2>Not on this page</h2><dl class="leftout">{#each D.leftOut as [what, why]}<div><dt>{what}</dt><dd>{why}</dd></div>{/each}</dl>{/if}
<h2><label for="any">Anything else</label></h2>
<textarea id="any" placeholder="About the whole project, or many things at once" value={S.v.any || ''} oninput={(e) => { const t = e.currentTarget.value; set('any', t.trim() ? t : ''); }}></textarea>
<p class="intro" style="margin-top:24px">{live ? 'Your answers are kept in the project while you write.' : 'Your answers stay in this browser until you have given them to your agent.'} Made on {D.made}.</p>
