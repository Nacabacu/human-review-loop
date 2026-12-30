import { flushSync, mount } from 'svelte';
import { answer, status } from './answers.svelte.ts';
import App from './App.svelte';
import { D, items, live } from './model.ts';
import { large, open, route, visit } from './view.svelte.ts';

mount(App, { target: document.body, anchor: document.body.firstChild! });
addEventListener('hashchange', route);
route();
if (live) { // serve.ts says when the page was built again
  const events = new EventSource('/-/events'); events.onopen = () => { status.connected = true; };
  events.addEventListener('new', () => { if (/^(TEXTAREA|INPUT)$/.test(document.activeElement?.tagName || '') || document.querySelector('dialog[open]')) status.newer = true; else location.reload(); });
}
// for check.ts and the tests
Object.assign(window, { review: { data: D, items, open, visit, answer, large, flush: flushSync } });
