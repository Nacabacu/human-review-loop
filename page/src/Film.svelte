<script lang="ts">
  import { media, type Clip } from './model.ts';
  // bare: the buttons under a pair play it, and nothing covers the picture
  let { v, alt, bare = false }: { v: Clip; alt: string; bare?: boolean } = $props();
</script>
{#if v.src}<!-- svelte-ignore a11y_media_has_caption --><video src={media[v.src]} controls={!bare} muted loop={!bare} playsinline preload={bare ? 'auto' : 'metadata'} aria-label={alt} onloadedmetadata={(e) => e.currentTarget.classList.toggle('broad', e.currentTarget.videoWidth > e.currentTarget.videoHeight)}></video>
{:else}<div class="nofilm"><b>No film</b>{v.why}</div>{/if}
