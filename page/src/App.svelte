<script lang="ts">
  import Back from './Back.svelte';
  import Bar from './Bar.svelte';
  import Large from './Large.svelte';
  import Menu from './Menu.svelte';
  import PartPage from './PartPage.svelte';
  import Peek from './Peek.svelte';
  import StartPage from './StartPage.svelte';
  import { view } from './view.svelte.ts';
</script>
<div class="body">
  <Menu />
  <main id="main" tabindex="-1">{#key view.turn}{#if view.part && view.section}<PartPage part={view.part} s={view.section} />{:else}<StartPage />{/if}{/key}</main>
</div>
<Back />
<Bar />
<Large />
<Peek />
