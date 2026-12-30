# Human review loop

**One page to look at everything your AI agent made, say what you think, and see that it listened.**

A skill for Claude Code, Codex, Cursor, Gemini CLI, GitHub Copilot and other coding agents. For games, apps and websites.

<p align="center"><img src="docs/loop.gif" width="640" alt="A review page of a game. The pointer clicks on a friendly gull, and somebody types: Much too friendly. He steals my letters! They press Send, and the comment flies to the agent. The next page shows the gull before and now, with an angry eye and a stolen letter. They press Looks good."></p>

- **See everything in one place:** screens, art, films, sounds, texts, decisions and open questions.
- **Comment on the spot, then press Send.** Your agent gets all of it. Nothing to copy into the chat.
- **See what was done:** your words, the answer, and before and after.
- **What you approved is guarded.** If it changes later, it comes back to the top.

## Quick start

**1. Install it** in your project. You need [Node](https://nodejs.org) 22.18 or newer, and Chrome, Chromium or Edge.

```bash
npx skills add Nacabacu/human-review-loop
```

For all your projects, as a plugin, or without the installer: [other ways to install](#install-update-remove).

**2. Tell your agent:** "Set up human review in this project." It builds the first page and opens it for you.

**3. Look, comment, and press Send.** What you write is saved while you write.

**4. Go on when the page says that the next round is ready.** Repeat until everything looks good.

Claude Code starts as soon as you press Send. Some other agents have to be told "I sent it". You can press Send again while your agent works: nothing is lost, and it reads it at its next step.

### Let only one agent listen

After it gives you the page, your agent listens for Send. **Let only one agent do that for each project.** If two listen, both get the same answer, and both start to change the same files.

- **More agents or chats?** They can work on the project. Tell them: "Don't listen to the review page. Another agent does."
- **Another agent takes over?** Tell the first one: "Stop listening to the review page." Then tell the new one: "Listen to the review page, and give me its address." From then on, use the address that it gives you.
- **Nobody was listening?** The page says so, and what you sent is saved. Tell your agent "I sent it".
- **Several projects?** Each has its own page, and can have its own agent.

## Why not just the chat?

| You are making | What happens in a chat | What happens here |
|---|---|---|
| **A game** | You ask for a faster jump. Level 4, which you had approved, can't be finished any more. Nobody tells you. | Level 4 comes back to the top: "You approved this. It has changed since." |
| **An app** | You write nine comments about twelve screens. Seven get done. You find out later. | Every comment is on the next page with what was done about it. New pictures stand beside the old ones. |
| **A website** | "The button on the second page, no, the other one." | You click on the button. |

Tests can tell your agent whether the code runs. Only you can tell it whether the gull looks mean enough.

## What you can ask for

Say it in your own words. For example:

| You say | You get |
|---|---|
| "Set up human review in this project" | Your agent finds the screens, pictures, sounds, texts and documents, asks what it can't find out, and builds the first page |
| "Put everything about this project on one page" | The map of the app, every screen, icon, picture and text, the decisions and all documents. What is not there is listed with the reason, so nothing is missing without you knowing |
| "I have an idea for a game about soup. Set up human review" | The idea, a plan, the open questions with a recommendation for each, and first drafts of the screens. The page grows with the project |
| "Let me review all the screens before we go on" | Every screen, to tick or comment on |
| "Let me check every text" | The texts on a picture of their screen, one after the other. Say yes, or write the right one yourself |
| "Show me before and after" | Old and new, side by side |
| "Film how the card flips, before and after" | Both films side by side. One button plays them together, also slowly |
| "Which of these three designs?" | Pictures to choose from. Or all of them in the same place, to switch between |

Every text stands on its screen. Go from one to the next, say yes, or press **Correct it** and write it yourself:

![A picture of a menu screen with a numbered frame around each text. Beside it the text "Add to basket" in English and Thai, what was said about it, and the buttons Looks good, Correct it, Still not right and Next text.](docs/texts.png)

When a jump, a flip or a transition changes, the films of before and after play together, also slowly:

![Two films of the same jump side by side, "When you wrote this" and "Now", with one button and one slider for both.](docs/films.png)

## How the loop goes

![The loop: your agent builds one page, you look at it and press Send, all of it goes straight to your agent, and it makes the changes and builds the next page. It ends when everything looks good to you.](docs/diagram.svg)

You press **Send**, and your agent has everything you said:

![The page with the Send button, and below it the same comments as your agent receives them.](docs/send.png)

A new picture comes back first: what you said, what was done, and the old picture beside the new one, with a ring where you pointed. Still not right? Tap the place, tap a reason, and send it back.

![A level of a game before and now. A ring marks the crab that the comment was about. Below are the picture to tap, and buttons such as "Not fixed" and "Too small".](docs/again.png)

- **Nothing gets lost.** You answer everything at once, and it is saved before anything is changed. What you skipped is listed too, so silence never counts as a yes.
- **What you approved stays approved.** It is folded away, so each round is shorter than the last. If it changes, it comes back first.
- **You are not asked twice.** What you chose and what was done exactly as you said is only listed. Only what you have to see for yourself comes back, and each subject only once.
- **You have the last word.** Your agent can say "I did this", or "I couldn't, because". **Still not right** opens anything again.

**On another computer, or no server?** The page is also one file that works on its own. Open it anywhere, press **Copy all**, and paste the text into the chat.

## Three real situations

The projects are invented. The pages are real: [build them yourself](#try-the-examples).

### A platform game: a better jump breaks a level

Puffin Post has six levels. The jump felt "like the moon", so the agent made the puffin fall faster. That was right, and it made the gap in level 4 too wide. Levels 3, 5 and 6 have changed as well, but there the agent says why. For level 4 it has no reason, so the page says that this may be a mistake.

![Level 4 before and after. It was: can be finished, yes. Now: no. Why: nobody has said why, it may be a mistake.](docs/game.png)

### A booking app: three rounds on one screen

Pet owners book a visit at an animal clinic. The times were too small for a thumb. Then they were large, but only three were left. The third try got both right, and the rounds before are still there, each with its picture. In the same review, a price that had changed from €48 to €45 by mistake was caught.

![The screen for choosing a time: the last comment and what was done, the pictures before and after, and below them the round before.](docs/clinic.png)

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

Someone new can catch up from this page alone. Before your agent gives it to you, a script compares it with the project: pictures, icons, sounds, films and documents that are not on it are named, and so is a missing map, guide or list of decisions. Your agent adds them, or writes under **Not on this page** why they are not there.

![The start page of the platform game's review: what waits for you with one button to begin, the game as it is now, behind the game, and what is not on the page and why.](docs/start.png)

You can comment on all of it, from a palette to one chapter of the design document. What you decide on the page is added to the list of decisions by itself.

![The colors of the game by day, under a picture of a level.](docs/look.png)

### Pictures and films, without windows

Your agent photographs the real product, never a mock-up. It works without opening windows or playing sound on your computer:

| | Pictures | Films of an action |
|---|---|---|
| Websites and web games | Any size, light and dark | Taps, typing, keys and scrolling, with a dot where the finger is |
| Apps in the iOS Simulator | Each screen, light and dark | Yes. A test or your agent has to do the tapping |
| Apps in the Android Emulator | Each screen, light and dark | Yes. Not tried with a real emulator yet |

Real phones are left alone, because they may show private things.

### It stays up to date

The skill tells your agent to bring the page up to date whenever it finishes something you can see, hear or read: the change waits for your tick, and screenshots, plans and documents follow. So that new chats do this too, the agent offers to add three lines to your project's `AGENTS.md` or `CLAUDE.md`. Comments you haven't sent yet are kept when you reload.

There is also search, a light and a dark look, and a layout for phones.

## Private by design

There is no account, and nothing leaves your computer. The page is one HTML file. With Send, a small server on your own computer shows it at an address that nobody else can open, and keeps what you write in your project. Without it, your answers stay in your browser until you copy them. What you approved and said is kept in your project's `review/` folder, so it can live in git, and a new chat or another agent can go on from there.

## Install, update, remove

The [installer](https://github.com/vercel-labs/skills) finds the agents you have and asks where to put the skill. Add `-g` to have it in all your projects. It sends anonymous usage data to its makers unless you put `DISABLE_TELEMETRY=1` in front.

<details>
<summary>As a plugin for Claude Code</summary>

Use this instead of the installer, not beside it. In Claude Code:

```
/plugin install human-review-loop --marketplace Nacabacu/human-review-loop
```

Or in a terminal, also for older versions:

```bash
claude plugin marketplace add Nacabacu/human-review-loop
claude plugin install human-review-loop@nacabacu
```

To update it: `claude plugin update human-review-loop@nacabacu`. To remove it: `claude plugin uninstall human-review-loop@nacabacu`.

</details>

<details>
<summary>Without the installer, or for another agent</summary>

Download this repository and copy the folder `skills/human-review-loop` to where your agent looks for skills:

| Agent | In one project | In all projects |
|---|---|---|
| Claude Code | `.claude/skills/` | `~/.claude/skills/` |
| Codex, Cursor, Gemini CLI, GitHub Copilot, OpenCode | `.agents/skills/` | see your agent's guide |

An agent that doesn't know skills can still use it, if it can read files and run commands. Tell it: "Read `skills/human-review-loop/SKILL.md` and follow it."

</details>

| | |
|---|---|
| Update, if you used the installer | `npx skills update human-review-loop` |
| Remove, if you used the installer | `npx skills remove human-review-loop` |

For pictures of an app in a simulator you also need Xcode or the Android SDK. There is nothing else to install.

## Try the examples

```bash
sh examples/build.sh
```

Then open one with Send, and see in the terminal what an agent would get:

```bash
node skills/human-review-loop/scripts/serve.ts examples/platformer/review/content.json --open
```

Or open the file `examples/<name>/review/human-review.html`. For the first page of a story, open `page-1.html` beside it.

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
| [`scripts/setup.ts`](skills/human-review-loop/scripts/setup.ts) | Looks at a project, and writes the first files |
| [`scripts/build.ts`](skills/human-review-loop/scripts/build.ts) | Content to page |
| [`scripts/serve.ts`](skills/human-review-loop/scripts/serve.ts) | Shows the page at a private address, and waits for Send |
| [`scripts/answer.ts`](skills/human-review-loop/scripts/answer.ts) | Saves an answer, and what was done about it |
| [`scripts/rounds.ts`](skills/human-review-loop/scripts/rounds.ts) | Compares what was approved with what is there now |
| [`scripts/shots.ts`](skills/human-review-loop/scripts/shots.ts) | Pictures and films of web pages |
| [`scripts/phone.ts`](skills/human-review-loop/scripts/phone.ts) | Pictures and films of apps in a simulator |
| [`scripts/check.ts`](skills/human-review-loop/scripts/check.ts) | Uses a page like a person would, and reports what is broken |

Everything is TypeScript. Node runs the scripts as they are. The page is made with [Svelte](https://svelte.dev), and its finished form is in the skill, so you don't need Svelte to use it. To change the page: `npm install`, edit `page/src`, then `npm run page`.

`npm test` runs all tests in a few minutes. They run on macOS and Linux for every pull request, and have not run on Windows yet. The skill was made with Claude Code. Installing was also tried for Codex, Cursor, Gemini CLI, GitHub Copilot and OpenCode, but the skill has not been used in them yet. If something doesn't work in yours, please open an issue.

Changes come as pull requests. [`AGENTS.md`](AGENTS.md) says how, for people and for agents.

## License

[MIT](LICENSE)
