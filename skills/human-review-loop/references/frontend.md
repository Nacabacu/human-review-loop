# A website, app or component library

| Part | What to show | Where it comes from |
|---|---|---|
| Decide | Layouts, wording, what to leave out. Options as pictures | Drafts behind a flag or a query parameter |
| What I changed | Before and after of every changed page, desktop and phone | The old version from git in a second folder, or the live site |
| Pages | Every route, desktop and phone | The router |
| States | Empty, loading, error, very long text, no permission, offline, first visit | `run` in `shots.json`, test data, mocked answers |
| Components | Each with its variants, sizes and states | Storybook or the design system |
| Words | Buttons, errors, mails, empty states. A table by page, one column for each language | Translation files, source |
| Look | The current design: every color with its name (`colors`), type sizes, spacing, buttons with their states | Theme file, tokens |
| Assets | Every logo, icon, photo and drawing, in sections by kind, and the pages each is on. `layout: grid`, `maxSide: 400` | Asset folders, icon set |
| Plans | What is live, what is next, what is missing before launch | Roadmap, issues, README |
| Decisions | What was decided and why | Decision log, documents, commit messages |
| Documents | Brief, style guide, research | `docs/`, each with `file` |

**Getting pictures**
- `shots.ts` takes a list of addresses, sizes and light or dark. `run` brings a page into its state: click, type, open the menu. `full` takes the whole page.
- `shots.ts` names pages that are wider than their window. That is nearly always a fault on phones.
- One item for each page and size, with two pictures (before, after), so that a tick means one thing. The booking page on a phone is its own item.
- For before and after, run the old version beside the new one (`git worktree add`, another port) with the same data, window, clock and scroll position, so that only your change differs.
- A static site needs no server: `url` may be a path to a file, with `?…` too.
- Use fixed test data and stop animations. Otherwise every new picture looks changed, and ticks are lost.
- A `links` entry to the running page lets the person try it. Say that it needs the server.

**Getting films**
- For what moves: a menu that opens, a payment, dragging. `films` in `shots.json` taps, types and scrolls like a person, with a dot where the finger is. One action for each film.

**An app on a phone**
- `phone.ts` installs the build, opens each screen, and takes pictures and films in the iOS Simulator or the Android Emulator. Build for the simulator first.
- Getting to a screen, the best way first: a deep link (`open`), a launch argument that a debug build understands (`args`), a UI test or Maestro flow (`run`), or your own taps with a simulator tool while it films. Adding a launch argument changes the project, so ask before you do that.
- The iOS Simulator has no command for a tap. On Android, `run` can be `adb -s $DEVICE shell input tap 200 600`.
- Name a simulator with `device` when more than one is running: another program may be using the others.
- Push messages, camera, real payments and speed can't be judged in a simulator. Say so on the page.

**Look before the person does**
- Text that is cut off or overflows, at 390 pixels wide and in the longest language.
- Contrast in light and dark, focus that can be seen, targets a finger can hit.
- Pictures that are a login page, a cookie banner or a spinner by mistake.
- What happens after the main button is pressed: does the form arrive somewhere, is there an answer?
- Prices, dates and phone numbers that differ between old and new.
- What is broken in your own work you repair. What is broken in the user's work goes on the page, with a drafted fix.
