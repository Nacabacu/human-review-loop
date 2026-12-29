# Human review loop

**Your AI agent builds a lot, fast. This gives you one page to look at all of it, say what you think, and see that it listened.**

A skill for Claude Code, Codex, Cursor, Gemini CLI, GitHub Copilot and other coding agents.

![The loop: your agent builds one page, you look at it, you paste one text back, your agent makes the changes and builds the next page. It ends when everything looks good to you.](docs/diagram.svg)

## When you need it

| You are making | What happens in a chat | What happens here |
|---|---|---|
| **A game** | You ask for a faster jump. Level 4, which you had approved, can't be finished any more. Nobody tells you. | Level 4 comes back to the top: "You approved this. It has changed since." |
| **An app** | You write nine comments about twelve screens. Seven get done. You find out later. | Every comment comes back with what was done about it, and the old picture beside the new one. |
| **A website** | "The button on the second page, no, the other one." | You click on the button. |

Tests can tell your agent whether the code runs. Only you can tell it whether the gull looks mean enough.

## Install

```bash
npx skills add Nacabacu/human-review-loop
```

The [installer](https://github.com/vercel-labs/skills) finds the agents you have and asks where to put the skill. Add `-g` to have it in all your projects. It sends anonymous usage data to its makers unless you put `DISABLE_TELEMETRY=1` in front.

<details>
<summary>Without the installer, or for another agent</summary>

Download this repository and copy the folder `skills/human-review-loop` to where your agent looks for skills:

| Agent | In one project | In all projects |
|---|---|---|
| Claude Code | `.claude/skills/` | `~/.claude/skills/` |
| Codex, Cursor, Gemini CLI, GitHub Copilot, OpenCode | `.agents/skills/` | see your agent's guide |

An agent that doesn't know skills can still use it, if it can read files and run commands. Tell it: "Read `skills/human-review-loop/SKILL.md` and follow it."

</details>

You need Python 3.9 or newer. For screenshots and checks you also need Node 22 or newer and Chrome, Chromium or Edge. With [Pillow](https://pypi.org/project/pillow/), pages get much smaller.

Then ask in your own words:

> Let me review all the screens before we go on.

## How the loop goes

![Five steps: everything on one page, a click on a crab with a comment, one text pasted into the chat, what you said beside what was done, and a warning that an approved level has changed.](docs/loop.gif)

- **Nothing gets lost.** Your whole answer is one text, and it is saved before anything is changed. What you skipped is listed too, so silence never counts as a yes.
- **What you approved stays approved.** It is folded away, so each round is shorter than the last. If it changes, it comes back first.
- **You have the last word.** Your agent can say "I did this", or "I couldn't, because". Only your **Looks good** closes something.

## Three real situations

The projects are invented. The pages are real: [build them yourself](#try-the-examples).

### A platform game: a better jump breaks a level

Puffin Post has six levels. The jump felt "like the moon", so the agent made the puffin fall faster. That was right, and it made the gap in level 4 too wide. Levels 3, 5 and 6 have changed as well, but there the agent says why. For level 4 it has no reason, so the page says that this may be a mistake.

![Level 4 before and after. It was: can be finished, yes. Now: no. Why: nobody has said why, it may be a mistake.](docs/game.png)

### A booking app: three rounds on one screen

Pet owners book a visit at an animal clinic. The times were too small for a thumb. Then they were large, but only three were left. The third try got both right, and the whole conversation is still there. In the same review, a price that had changed from €48 to €45 by mistake was caught.

![The screen for choosing a time, with what was said and done in rounds 1 and 2, and the pictures before and after.](docs/clinic.png)

The way to a visit is on the page too, with the emergencies and the ways back:

![A map of the booking, from choosing the animal to the finished appointment.](docs/flow.png)

### An ordering site: decide by looking

A noodle bar needs a front page. You choose between pictures, with a recommendation and the reason for it.

![Questions with options, each with a recommendation.](docs/choose.png)

## The whole project on one page

You decide better when you can look things up. So the page doesn't only hold what waits for you. It also shows the project as it is now, and what is behind it:

| | |
|---|---|
| **Your turn** | Questions with options, what was changed, what you asked for |
| **As it is now** | A guide to how it works, every screen, the current design, all assets, words, sounds, prices and rules, flows |
| **Behind it** | Plans, every decision with its reason, documents |

![The start page of the platform game's review: your turn, the game as it is now, and behind the game.](docs/start.png)

You can comment on all of it, from a palette to one chapter of the design document. What you decide on the page is added to the list of decisions by itself.

![The colors of the game by day, under a picture of a level.](docs/look.png)

### It stays up to date

The skill tells your agent to bring the page up to date whenever it finishes something you can see, hear or read: the change waits for your tick, and screenshots, plans and documents follow. So that new chats do this too, the agent offers to add three lines to your project's `AGENTS.md` or `CLAUDE.md`. Comments you haven't sent yet are kept when you reload.

There is also search, a light and a dark look, and a layout for phones.

## Private by design

The page is one HTML file. It needs no server and no account, and sends nothing anywhere. Your answers stay in your browser until you copy them. What you approved and said is kept in your project's `review/` folder, so it can live in git, and a new chat or another agent can go on from there.

## Try the examples

```bash
sh examples/build.sh
```

Then open `examples/<name>/review/human-review.html`. For the first page of a story, open `page-1.html` beside it.

| Example | What it is |
|---|---|
| [`platformer`](examples/platformer) | The game above, with its design, assets, plans and decisions. You can [play it](examples/platformer/app/index.html) |
| [`clinic`](examples/clinic) | The booking app above, in three rounds, English and Spanish, with what the clinic asked for |
| [`noodles`](examples/noodles) | The ordering site above, in two rounds. Its first page is `first-page.html` |
| [`game`](examples/game) | Creatures with Thai names, their family tree, levels, sounds |
| [`frontend`](examples/frontend) | Three layouts to choose from |
| [`flow`](examples/flow) | A map of borrowing a city bike |

## Under the hood

Your agent writes what you should see into `review/content.json`, and a script turns that into the page. Another script saves your answers and compares every later page with what you approved, so this does not depend on the agent's memory.

| | |
|---|---|
| [`SKILL.md`](skills/human-review-loop/SKILL.md) | What your agent reads |
| [`references/`](skills/human-review-loop/references) | The content format, and guides for games, websites and flows |
| [`scripts/build.py`](skills/human-review-loop/scripts/build.py) | Content to page |
| [`scripts/answer.py`](skills/human-review-loop/scripts/answer.py) | Saves an answer, and what was done about it |
| [`scripts/rounds.py`](skills/human-review-loop/scripts/rounds.py) | Compares what was approved with what is there now |
| [`scripts/shots.mjs`](skills/human-review-loop/scripts/shots.mjs) | Screenshots of web pages |
| [`scripts/check.mjs`](skills/human-review-loop/scripts/check.mjs) | Uses a page like a person would, and reports what is broken |

`sh tests/run.sh` runs all tests in a minute or two. So far they have run on macOS only. The skill was made with Claude Code. Installing was also tried for Codex, Cursor, Gemini CLI, GitHub Copilot and OpenCode, but the skill has not been used in them yet. If something doesn't work in yours, please open an issue.

## License

[MIT](LICENSE)
