<script lang="ts" generics="K extends string">
  let { list, now, pick }: { list: [K, string][]; now: K; pick: (k: K) => void } = $props();
</script>
<div class="chips">{#each list as [k, name]}<button type="button" aria-pressed={k === now} onclick={() => pick(k)}>{name}</button>{/each}</div>
