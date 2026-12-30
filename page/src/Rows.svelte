<script lang="ts">
  import Actions from './Actions.svelte';
  import { fine, isOld, said, sent, talked, topics } from './answers.svelte.ts';
  import Comment from './Comment.svelte';
  import { codeOf, type Item, type Section } from './model.ts';
  import News from './News.svelte';
  import Pictures from './Pictures.svelte';
  import { talking, view } from './view.svelte.ts';
  import Words from './Words.svelte';
  let { s, list }: { s: Section; list: Item[] } = $props();
  const cols = s.cols!, wide = matchMedia('(max-width:860px)').matches && cols.length > 3, last = Math.max(0, cols.length - 1), saying = (i: Item) => talking.has(i.id) || !!said(i) || !!topics(i).length;
</script>
<div class={wide ? 'scroll' : ''}><table class="rows"><tbody>
  <tr class="names">{#each cols as c}<th scope="col">{c}</th>{/each}<th aria-label="Your answer"></th></tr>
  {#each list as i (i.id)}
    {#if i.head || i.pics}<tr class="headrow"><td colspan={cols.length + 1}>{i.head || ''}{#if i.pics}<Pictures {i} list={i.pics} />{/if}</td></tr>{/if}
    <tr class={{ isgood: fine(i), issaid: talked(i), here: view.here === i.id }} id="i-{i.id}" data-i={i.id}>
      {#each i.cells! as c, n}<td lang={s.colLangs?.[n]} data-col={n && cols.length > 2 ? cols[n] : null}><Words t={c} of={i.id} />{#if !n}{#if i.id !== codeOf(i)}<small class="code">{codeOf(i)}</small>{/if}<News {i} />{/if}{#if n === last}{#if sent(i)}<p class="sent"><b>Sent.</b> {sent(i)}</p>{/if}{#if saying(i) || isOld(i)}<Comment {i} saying={saying(i)} />{/if}{/if}</td>{/each}
      <td><Actions {i} saying={saying(i)} inRow /></td>
    </tr>
  {/each}
</tbody></table></div>
