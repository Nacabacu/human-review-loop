<script lang="ts">
  import Actions from './Actions.svelte';
  import { fine, pins, reasons, said, sent, spot, talked, topics } from './answers.svelte.ts';
  import Comment from './Comment.svelte';
  import Earlier from './Earlier.svelte';
  import Films from './Films.svelte';
  import { allPics, D, items, live, media, paired, type Item } from './model.ts';
  import News from './News.svelte';
  import Pictures from './Pictures.svelte';
  import Question from './Question.svelte';
  import Words from './Words.svelte';
  import { codesIn, talking, view, visit } from './view.svelte.ts';
  // which: the name of its generation, when it stands beside its tree. The pictures come first there
  let { i, which = '' }: { i: Item; which?: string } = $props();
  const saying = $derived(talking.has(i.id) || !!said(i) || !!topics(i).length || !!reasons(i).length || !!spot(i)), note = $derived([i.tag, !i.auto && !i.options && i.id.length < 20 && i.id].filter(Boolean).join(' · ')), was = $derived(sent(i));
  // After a comment the proof comes first: the pictures the person pointed at, or else all that changed. The rest is folded away, and says so
  const placed = $derived(paired(i.pics || [])), pointed = $derived([...placed.pairs, ...placed.rest.map((x) => [x])].filter((l) => l.some(({ p }) => p.pins))), proof = $derived(which || !i.said ? [] : pointed.length ? pointed : placed.pairs), first = $derived(new Set(proof.flat().map(({ n }) => n)));
  const others = $derived(proof.length ? new Set((i.pics || []).map((_, n) => n).filter((n) => !first.has(n))) : new Set<number>()), changed = $derived(placed.pairs.filter((l) => !proof.includes(l)).length);
  const long = $derived(!!(proof.length || (i.said && i.videos?.some((v) => v.tag))) && (i.text || '').length + (i.html || '').replace(/<[^>]+>/g, '').length > 220);
  // a file of the project opens from the disk: the server gives out nothing but this page
  const follow = (e: Event, href: string) => { if (!live || /^https?:/.test(href)) return; e.preventDefault(); fetch('/-/open', { method: 'POST', body: href }).catch(() => {}); };
  const play = (key: string) => { view.song = view.song === key ? null : key; };
</script>
{#snippet words()}
  {#if i.text}<p><Words t={i.text} of={i.id} /></p>{/if}
  {#if i.text2}<p lang={D.lang2}><Words t={i.text2} of={i.id} /></p>{/if}
  {#if i.html}<div class="doc" {@attach codesIn(i)}>{@html i.html}</div>{/if}
{/snippet}
<article class={{ isgood: fine(i), issaid: talked(i), here: !which && view.here === i.id }} id="i-{i.id}" data-i={i.id}>
  {#if which}<p class="which">{which}</p>{/if}
  <div class="top"><h3>{i.options ? i.id + '. ' : ''}{i.name}</h3><small>{note}</small>{#if i.name2}<div class="second" lang={D.lang2}>{i.name2}</div>{/if}</div>
  {#if which && i.pics}<Pictures {i} list={i.pics} />{/if}
  <News {i} />
  {#if i.cells}<dl class="facts">{#each i.cells.slice(1) as c, n}<div><dt>{i.section.cols![n + 1]}</dt><dd lang={i.section.colLangs?.[n + 1]}><Words t={c} of={i.id} /></dd></div>{/each}</dl>{/if}
  {#if !long && !proof.length}{@render words()}{/if}
  {#if !which && i.pics}<Pictures {i} list={i.pics} only={proof.length ? first : undefined} />{/if}
  {#if !long && proof.length}{@render words()}{/if}
  {#if i.videos}<Films {i} list={i.videos} />{/if}
  {#if i.facts}<dl class="facts">{#each i.facts as [n, v]}<div><dt>{n}</dt><dd>{v}</dd></div>{/each}</dl>{/if}
  {#if i.colors}<ul class="colors">{#each i.colors as [n, c]}<li><i style:background={c}></i><b>{n}</b><span>{c}</span></li>{/each}</ul>{/if}
  {#if i.sounds}
    <div class="sounds">
      {#each i.sounds as s, n}
        {const key = $derived(i.id + '|' + n)}
        <button type="button" class={['play', { on: view.song === key }]} onclick={() => play(key)}>{s.label || 'Play'}</button>
        {#if view.song === key}<!-- svelte-ignore a11y_autoplay --><audio src={media[s.src!]} loop={!!s.loop} autoplay onended={() => (view.song = null)}></audio>{/if}
      {/each}
    </div>
  {/if}
  {#if i.links}<div class="links">{#each i.links as l}<a href={l.href} target="_blank" rel="noreferrer" onclick={(e) => follow(e, l.href)}>{l.label}</a>{/each}</div>{/if}
  {#if i.next?.length}<div class="exits">Leads to {#each i.next as n}<button type="button" onclick={() => visit(items.get(n.to))}>{n.label ? n.label + ' ' : ''}→ {items.get(n.to)!.name}</button>{/each}</div>{/if}
  {#if i.options}<Question {i} />{/if}
  {#if i.why}<p class="why"><Words t={i.why} of={i.id} /></p>{/if}
  <Actions {i} {saying} />
  {#if was}<p class="sent"><b>Sent.</b> {was}</p>{/if}
  <Comment {i} {saying} />
  {#if pins(i).length}<ol class="spots">{#each pins(i) as p}<li>{p.t}{allPics(i).length > 1 ? ` (${p.p})` : ''}</li>{/each}</ol>{/if}
  <Earlier {i} />
  {#if long || others.size}<details class="more"><summary>More about this{#if others.size}<span>{changed ? `${changed} other picture${changed > 1 ? 's' : ''} changed too` : `${others.size} more picture${others.size > 1 ? 's' : ''}`}</span>{/if}</summary>{#if long}{@render words()}{/if}{#if others.size}<Pictures {i} list={i.pics!} only={others} />{/if}</details>{/if}
</article>
