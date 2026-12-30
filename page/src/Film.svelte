<script lang="ts">
  import { media, shape, type Clip, type Pic } from './model.ts';
  // bare: the buttons under a pair play it, and nothing covers the picture
  // over: the picture this film is of. The film plays in its place, so that nobody sees the same thing twice
  let { v, alt, bare = false, over }: { v: Clip; alt: string; bare?: boolean; over?: Pic } = $props();
  let same = $state(false), begun = $state(false);
  const measure = (e: HTMLVideoElement) => { e.classList.toggle('broad', e.videoWidth > e.videoHeight); same = !!over && Math.abs(shape(over) / (e.videoWidth / e.videoHeight) - 1) < .06; };
</script>
{#if v.src}<!-- svelte-ignore a11y_media_has_caption --><video src={media[v.src]} controls={!bare} muted loop={!bare} playsinline preload={bare ? 'auto' : 'metadata'} aria-label={alt} class={{ over: same, begun }} ontimeupdate={(e) => { if (e.currentTarget.currentTime > 0) begun = true; }} onplay={() => (begun = true)} onloadedmetadata={(e) => measure(e.currentTarget)}></video>
{:else}<div class="nofilm"><b>No film</b>{v.why}</div>{/if}
