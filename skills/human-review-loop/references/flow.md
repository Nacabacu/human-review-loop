# A flow

For sign-up, checkout, onboarding, booking, support, a dialogue tree, a level path. It may exist, or be only an idea. The person should be able to walk it with their eyes and stop where it feels wrong.

| Part | What to show |
|---|---|
| Decide | Choices that change the path: when to ask for something, what may be skipped, what happens after a failure |
| The flow | `"flow": true`. One section for each kind of person or goal: first visit, coming back, guest |
| Screens | Each step large, with its words, when the map's pictures are not enough |
| What I filled in | Everything you assumed because nobody had said, each with a tick |
| Words, Look, Decisions, Documents | What exists already: the words of each step, the colors and buttons, what was decided and why, the brief |
| Not designed yet | Gaps you know of, one item each. With the flow, not under *Your turn* |

**Writing steps**
- One step is one thing a person sees or does. Name it as they would: "Add a card", not "PaymentMethodForm".
- `text` says what they see, what they must know or have at hand, and what is saved.
- Label every way out with what makes it happen: "Declined", "Skip", "Code is old".
- `choice` is for decisions of the system or the person that have no screen of their own.
- For an existing product, take the steps from the running product and the code, including the ways back that nobody drew. For an idea, draw simple screens: copy `assets/draft-screens.html`, write each screen as a few lines, and photograph it with `shots.mjs` at `draft-screens.html?s=<screen>`. Say on the page that they are drafts, and mark with `tag` which steps came from the user and which you added.

**Walk these paths before you show it**
- Failure: declined, wrong code, no connection, no permission, sold out.
- Leaving: Back, closing in the middle, coming back tomorrow, on another device.
- Already done: has an account, has paid, opens the link twice.
- Shortest way: count the steps and fields from start to end, and put the number on the page.

A dead end that the builder names is either a gap, a missing arrow or an `end`. Decide which. A real gap becomes a question or an entry under *Not designed yet*.
