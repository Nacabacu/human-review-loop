<script lang="ts">
  // Films of the same movement start at the same moment, and again when the longest has ended. Slowly, or with the slider, a person sees what differs.
  let { n = 2 }: { n?: number } = $props();
  let bar: HTMLElement, on = $state(false), slow = $state(false), at = $state(0), long = $state(1);
  const all = () => [...bar.closest('[data-together]')!.querySelectorAll('video')], pace = (v: HTMLVideoElement) => { v.playbackRate = slow ? .25 : 1; };
  const start = (from = 0) => { for (const v of all()) { pace(v); v.currentTime = from; if (from < v.duration || !v.duration) v.play().catch(() => {}); } };
  $effect(() => {
    const l = all(), size = () => { long = Math.max(.1, ...l.map((v) => (Number.isFinite(v.duration) ? v.duration : 0))); };
    const end = () => { if (on && l.every((v) => v.ended)) setTimeout(() => { if (on) start(); }, 500); };
    size(); for (const v of l) { v.addEventListener('ended', end); v.addEventListener('durationchange', size); }
    return () => { for (const v of l) { v.removeEventListener('ended', end); v.removeEventListener('durationchange', size); } };
  });
  $effect(() => { if (!on) return; let f = 0; const step = () => { at = Math.max(...all().map((v) => v.currentTime)); f = requestAnimationFrame(step); }; step(); return () => cancelAnimationFrame(f); });
  const pause = () => { on = false; for (const v of all()) v.pause(); };
  const play = () => { if (on) return pause(); on = true; start(at < long - .05 ? at : 0); };
  const slowly = () => { slow = !slow; for (const v of all()) pace(v); if (!on) play(); };
  const seek = (e: Event) => { pause(); at = +(e.currentTarget as HTMLInputElement).value; for (const v of all()) v.currentTime = at; };
</script>
<div class="together" bind:this={bar}><button type="button" onclick={play}>{on ? 'Pause' : n > 2 ? 'Play all' : 'Play both'}</button><button type="button" aria-pressed={slow} onclick={slowly}>Slowly</button><input type="range" min="0" max={long} step="0.01" value={at} oninput={seek} aria-label="Moment in the films"></div>
