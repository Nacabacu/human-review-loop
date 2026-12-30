import { flushSync, mount } from 'svelte';
import { answer, status } from './answers.svelte.ts';
import App from './App.svelte';
import { D, items, live, shelves, turns } from './model.ts';
import { goIn, large, open, route, visit } from './view.svelte.ts';

mount(App, { target: document.body, anchor: document.body.firstChild! });
addEventListener('hashchange', route);
route();
if (live) { // serve.ts says when the page was built again. The page never changes while somebody looks at it
  const events = new EventSource('/-/events'); events.onopen = () => { status.connected = true; };
  events.addEventListener('new', (e) => { if (document.hidden && !document.querySelector('dialog[open]')) location.reload(); else status.newer = Number((e as MessageEvent).data) || 1; });
}
// for check.ts and the tests
Object.assign(window, { review: { data: D, turns, pages: [...turns, ...shelves.flatMap((g) => g.parts)], items, open, visit, show: goIn, answer, large, flush: flushSync } });
