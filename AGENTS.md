# For agents that work on this repository

This is the source of the skill `human-review-loop`. To *use* the skill, read [`SKILL.md`](skills/human-review-loop/SKILL.md) instead.

## Where things are

| | |
|---|---|
| `skills/human-review-loop/` | What people install. Everything in it reaches them, and nothing outside it does |
| `skills/human-review-loop/assets/page.js` | Made from `page/src` by `npm run page`. Never edit it by hand |
| `.claude-plugin/marketplace.json` | Lets people install the skill's folder as a plugin for Claude Code, from this repository |
| `skills/human-review-loop/README.md` | The text of the plugin. It must name everything the skill runs, opens or sends |
| `page/src/` | The review page, in Svelte |
| `examples/` | Small projects with a review page. `sh examples/build.sh` builds them, and the tests use them |
| `tests/` | One file for each subject. `tests/lib.ts` and `tests/project.ts` are shared |
| `docs/` | Pictures for the README. `sh examples/build.sh && node docs/pictures.ts` takes them again. `ONLY=loop` makes only the animation, `ONLY=pictures` all the others, and `KEEP=<folder>` also saves it as a film |

## Commands

```bash
npm install                      # only for the types and the page
npm run page                     # after a change in page/src
npm run types
npm test                         # everything, about two minutes, needs Chrome
node tests/shots.test.ts         # one test
```

## What must stay true

- **Nothing to install.** The scripts use Node 22.18 and Chrome, no packages and no network. Node runs the TypeScript as it is, so use only syntax that can be erased (no `enum`, no `namespace`), and write `.ts` in imports.
- **The page is one file** that works offline, in light and dark, on a phone and with a keyboard.
- **An answer is never lost.** Ids, saved rounds and texts that were copied from an older page must keep working.
- **It works in any agent.** Say what to do, not which tool of one agent does it. If only one agent can do something, say what the others do instead.
- **Tests make no window and no sound,** and touch no simulator or phone of the person.
- **Say only what was tried.** The README names what has not been tested. Change that line only when you have tested it.
- **No private things** in examples, pictures or texts: no real names, paths or projects.
- Text for people is short and in plain words.

## Changes

1. Never push to `main`: `npx skills add` installs from there. Make a branch and open a pull request.
2. One subject for each pull request.
3. A change in behavior comes with a test that fails without it.
4. If people will notice the change, update `SKILL.md`, `references/` and the README with it.
5. Run `npm test` before you open the pull request. Look at the page yourself when you changed how it looks, and put a picture in the pull request.
6. When the skill itself changed, raise `version` in `skills/human-review-loop/.claude-plugin/plugin.json`. Without that, people who have it as a plugin don't get the change.
7. Fill in the template truthfully, also what you did not test and which agent wrote it. A person decides about merging.
