<script lang="ts">
  import { S, set } from './answers.svelte.ts';
  import Left from './Left.svelte';
  import { D, groups, live, round, waits } from './model.ts';
  import { open } from './view.svelte.ts';
  import Words from './Words.svelte';
  const how = live ? 'Comment on anything, then press Send. Your agent gets all of it at once, and this page changes when the next round is ready.' : 'Comment on anything. All you touch lands in the text at the bottom: press Copy all, paste it into the chat, then press Clear.';
</script>
<h1>{D.title}</h1>
<p class="intro"><Words t={D.intro || how} /></p>
{#if D.news}<p class={['news', { lost: round?.sections[0]!.lost }]}><b>Round {D.round}.</b> {D.news}</p>{/if}
{#each groups as g}
  <h2>{g}</h2>
  <div class="start">{#each D.parts.filter((p) => p.group === g) as p}<button type="button" onclick={() => open(p)}><b>{p.name}{#if waits(p)}<Left {p} />{/if}</b><span>{p.say}</span></button>{/each}</div>
{/each}
{#if D.leftOut}<h2>Not on this page</h2><dl class="leftout">{#each D.leftOut as [what, why]}<div><dt>{what}</dt><dd>{why}</dd></div>{/each}</dl>{/if}
<h2><label for="any">Anything else</label></h2>
<textarea id="any" placeholder="About the whole project, or many things at once" value={S.v.any || ''} oninput={(e) => { const t = e.currentTarget.value; set('any', t.trim() ? t : ''); }}></textarea>
<p class="intro" style="margin-top:24px">{live ? 'Your answers are kept in the project while you write.' : 'Your answers stay in this browser until you press Clear.'} Made on {D.made}.</p>
