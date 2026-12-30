<script lang="ts">
  import Actions from './Actions.svelte';
  import { fine, pins, said, sent, talked, topics } from './answers.svelte.ts';
  import Comment from './Comment.svelte';
  import { allPics, D, items, live, media, type Item } from './model.ts';
  import News from './News.svelte';
  import Pictures from './Pictures.svelte';
  import Question from './Question.svelte';
  import Words from './Words.svelte';
  import { codesIn, talking, view, visit } from './view.svelte.ts';
  // which: the name of its generation, when it stands beside its tree. The pictures come first there
  let { i, which = '' }: { i: Item; which?: string } = $props();
  const saying = $derived(talking.has(i.id) || !!said(i) || !!topics(i).length), note = $derived([i.tag, !i.auto && !i.options && i.id.length < 20 && i.id].filter(Boolean).join(' · ')), was = $derived(sent(i));
  // a file of the project opens from the disk: the server gives out nothing but this page
  const follow = (e: Event, href: string) => { if (!live || /^https?:/.test(href)) return; e.preventDefault(); fetch('/-/open', { method: 'POST', body: href }).catch(() => {}); };
  const play = (key: string) => { view.song = view.song === key ? null : key; };
</script>
<article class={{ isgood: fine(i), issaid: talked(i), here: !which && view.here === i.id }} id="i-{i.id}" data-i={i.id}>
  {#if which}<p class="which">{which}</p>{/if}
  <div class="top"><h3>{i.options ? i.id + '. ' : ''}{i.name}</h3><small>{note}</small>{#if i.name2}<div class="second" lang={D.lang2}>{i.name2}</div>{/if}</div>
  {#if which && i.pics}<Pictures {i} list={i.pics} />{/if}
  <News {i} />
  {#if i.cells}<dl class="facts">{#each i.cells.slice(1) as c, n}<div><dt>{i.section.cols![n + 1]}</dt><dd lang={i.section.colLangs?.[n + 1]}><Words t={c} of={i.id} /></dd></div>{/each}</dl>{/if}
  {#if i.text}<p><Words t={i.text} of={i.id} /></p>{/if}
  {#if i.text2}<p lang={D.lang2}><Words t={i.text2} of={i.id} /></p>{/if}
  {#if i.html}<div class="doc" {@attach codesIn(i)}>{@html i.html}</div>{/if}
  {#if !which && i.pics}<Pictures {i} list={i.pics} />{/if}
  {#each i.videos || [] as v}
    <figure><!-- svelte-ignore a11y_media_has_caption --><video src={media[v.src]} controls muted loop playsinline preload="metadata" aria-label={v.label || i.name}></video>{#if v.label}<figcaption>{v.label}</figcaption>{/if}</figure>
  {/each}
  {#if i.facts}<dl class="facts">{#each i.facts as [n, v]}<div><dt>{n}</dt><dd>{v}</dd></div>{/each}</dl>{/if}
  {#if i.colors}<ul class="colors">{#each i.colors as [n, c]}<li><i style:background={c}></i><b>{n}</b><span>{c}</span></li>{/each}</ul>{/if}
  {#if i.sounds}
    <div class="sounds">
      {#each i.sounds as s, n}
        {const key = $derived(i.id + '|' + n)}
        <button type="button" class={['play', { on: view.song === key }]} onclick={() => play(key)}>{s.label || 'Play'}</button>
        {#if view.song === key}<!-- svelte-ignore a11y_autoplay --><audio src={media[s.src]} loop={!!s.loop} autoplay onended={() => (view.song = null)}></audio>{/if}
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
</article>
