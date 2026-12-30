<script lang="ts">
  // A flow on a phone: the way from top to bottom, with where each choice leads. A step opens in its place
  import { flushSync } from 'svelte';
  import { fine, talked } from './answers.svelte.ts';
  import { stops, type Out } from './flow.ts';
  import { face, type Section } from './model.ts';
  import Picture from './Picture.svelte';
  import Thing from './Thing.svelte';
  import { follow, view } from './view.svelte.ts';
  let { s }: { s: Section } = $props();
  const list = stops(s); let out = $state(''), lit = $state('');
  $effect(() => { if (view.show && list.some((x) => x.i.id === view.show)) out = view.show; });
  function go(w: Out, e: Event) {
    if (w.away) return follow(w.to, e.currentTarget as Element, s.name);
    lit = w.to.id; document.getElementById('w-' + w.to.id)?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  }
  const pull = (id: string) => flushSync(() => { out = out === id ? '' : id; });
</script>
<p class="lead">Tap a step to see it large and to comment.</p>
<ol class="way">
  {#each list as { i, side, outs } (i.id)}
    {const p = $derived(face(i))}
    <li class={{ side, lit: lit === i.id, isgood: fine(i) || i.yes, issaid: talked(i) }} id="w-{i.id}">
      <button type="button" class="stop" aria-expanded={out === i.id} onclick={() => pull(i.id)}>{#if p?.src}<Picture {p} alt="" />{:else}<i class="nopic">{i.kind === 'choice' ? '?' : ''}</i>{/if}<span><b>{i.name}{fine(i) ? ' ✓' : talked(i) ? ' ✎' : ''}</b>{#if i.text}<small>{i.text}</small>{/if}</span></button>
      {#if out === i.id}<Thing {i} />{/if}
      {#if outs.length}<div class="outs">{#each outs as w}<button type="button" onclick={(e) => go(w, e)}>{w.back ? `↩ ${w.label ? w.label + ': ' : ''}back to ${w.to.name}` : `${w.label ? w.label + ' ' : ''}→ ${w.away ? w.to.section.name : w.to.name}`}</button>{/each}</div>{/if}
    </li>
  {/each}
</ol>
