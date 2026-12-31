---
name: human-review-loop
description: 'Builds a review page: one HTML file where a person looks at everything in a project that needs a human eye (screens, art, before and after, words, sounds, numbers, flows, open decisions) and at the project as it is now (design, assets, plans, documents), comments on anything, and sends one answer back. For games, apps, websites and flow or UX design. Sets itself up in new and existing projects, and takes pictures and films of websites and of apps in the iOS Simulator or Android Emulator. Use it when the user wants to see, compare, approve or give feedback on many things at once, for example "show me all the images", "let me review the screens", "compare before and after", "which of these designs", "map the user flow so I can check it", "human review", "set up human review", "record a video of the app", even if they do not say "review page". Also use it when the user pastes a text whose first line ends in "my review": that is the answer from such a page. Not for code review of a diff or a pull request.'
license: MIT
compatibility: Node 22.18 or newer. Chrome, Chromium or Edge for screenshots, films, the check and small pages. Xcode or the Android SDK only for apps in a simulator. No packages, no network.
---

# Human review loop

Some things only a person can judge: whether a picture is good, a joke is funny, a flow makes sense. Asking about them one by one in a chat is slow, and a long list of files is worse. This skill puts all of it on one page. The person looks, chooses, ticks and comments, and presses **Send** (or **Copy all**, and pastes one text into the chat). You act on that text.

It has four parts: **setting it up**, **building the page**, **keeping it up to date**, and **acting on the answer**. If the user has pasted a text that begins with "…: my review", go to [When the answer comes back](#when-the-answer-comes-back).

For one or two pictures or a single question, skip the page and ask in the chat.

Scripts are in `scripts/` beside this file. Below, `SKILL` stands for the folder this file is in: use its full path, and run the commands from the project's folder. They are TypeScript, and Node 22.18 or newer runs them as they are: nothing to install or to compile. Chrome is for screenshots, films, the check, and for making pictures small.

## Setting it up in a project

When the user asks to set this up, or when a page is wanted and there is none yet (no `review/content.json`, no `tools/review/`):

```bash
node SKILL/scripts/setup.ts            # only looks
node SKILL/scripts/setup.ts --write    # also writes review/content.json, what to photograph, and review/refresh.mjs
```

It finds how the project is run, its screens, documents, pictures, sounds, texts and colors, and lists what it can't tell. **Find those answers in the project first**, then ask the person what is left, all in one message.

- **An existing project:** tell the person in a few lines what you found and what you will leave out. The files it writes are only a start: go through every line with [step 2](#2-plan-the-parts) in mind, start the product, and take the pictures.
- **A new project,** only an idea so far: ask what it is, who it is for and what must work first, unless the chat says so already. Fill in `review/idea.md` and `review/plan.md` from the person's own words, put every open choice under *Decide* with your advice, map the way through it, and draft the first screens ([references/flow.md](references/flow.md)). When something real exists, it takes the place of its draft, under the same id. So the page grows with the project.

Then build, check and hand it over as below. From now on `node review/refresh.mjs` makes the page again. Offer once to add the lines for other chats ([below](#keeping-the-page-up-to-date)), and write them only after a yes.

## Building the page

If Chrome can't start here, for example because your tools run in a sandbox, ask for permission to run it outside. If that isn't possible, take the screenshots with a browser tool you have, build the page all the same, and tell the user that the check did not run.

### 1. Find out what needs a human eye

Look at the project before you plan the page: its README and docs, what changed lately, what is unfinished, what you were unsure about in this conversation. If `review/content.json` or `tools/review/` exists, the page exists already: extend it, keep its ids, and first see how far it is behind ([Keeping the page up to date](#keeping-the-page-up-to-date)). If `review/rounds/` exists, run `node SKILL/scripts/answer.ts review/content.json` to see what is still open.

Then read the guide that fits. Take from it what this project has, and leave out the rest:

| Project | Read |
|---|---|
| A game | [references/game.md](references/game.md) |
| A website, app or component library | [references/frontend.md](references/frontend.md) |
| A user flow, onboarding, checkout, service or dialogue tree | [references/flow.md](references/flow.md) |
| Anything else (documents, data, prompts, emails, print) | Use the parts below with that project's own things |

**Show the whole project**, unless the user asked for one thing only. What needs an answer comes first, but the project as it is now and what is behind it belong on the page too: a person decides better when they can look things up, and finds faults where nobody asked. If they named one thing, cover that and what depends on it.

### 2. Plan the parts

Plan three groups. This order matters, because it separates what waits for the person from what is only there to look up. Take the parts this project has:

| Group | Parts |
|---|---|
| **Your turn** | *Decide*: questions with options. Then things to tick, named after what they are: *What I changed* for your own work, *Old and new* when the user made the changes, *What I filled in* for things you assumed because nobody had said. Only this group counts as open. The page sorts it by what the person has to do: questions, done for you, changed again, new to look at |
| **The game as it is now** (or the app, the site) | *Guide*: how each part works, with a picture. *Screens*: every one. *Look*: the current design, with its `colors`, type, buttons and their states. *Assets*: every picture, icon and drawing, in sections by kind, and where each is used. *Words*, *Sound*, *Numbers*, *Flows* |
| **Behind the game** | *Plans*: where we are, what is next, what is missing. *Decisions*: what was decided, when and why. *Documents*: design, research, writing style |

Nothing in the last two groups has a tick, and everything in them can be commented on.

- **One place for everything.** Someone who has never seen the project must be able to catch up from this page alone: what it is, the way through it, every screen, icon, picture, text and sound, what was decided and why, and every document. Begin `intro` with what it is and where it stands. Make the ways through it maps (`flow`) with a screenshot on each step.
- **Every flow, not the main one.** Write down everything a person comes to do, and each way that ends differently: it fails, it is empty, somebody else has done it. Look in the documents, the routes and the end-to-end tests. Flow charts in a document become maps with one line (`"flow": true` with `file`). End-to-end tests already walk through the product: let them take a picture at each step.
- **Every text on its screen.** A text in a list is hard to judge. `"seen"` on the table puts each beside a picture of its screen, with a frame around it that lights up together with the text ([format.md](references/format.md#texts)).
- **All means all.** Read the asset folders, routes, text files and design tokens with a script and say how many there are ("All 125 icons"). Then let the script look for what you forgot: `node SKILL/scripts/missing.ts review/content.json`. Put each thing it names on the page, or into `leftOut` with a reason, which the page shows. Never write a reason only to make a line go away: "too much work" is not one.
- **It can't see everything.** It compares files. Whether every screen, state and text is there, you check against the routes and text files yourself.
- **Decisions** made on this page collect in a part *Decisions* by themselves. For older ones, give a part the id `decisions` and fill it from the project's own log (`file`). Without a log, collect them from documents, commit messages and this chat. Where no reason was written down, say that. Never invent one.
- **Documents** go in with `file`, as they are. Where one no longer matches the project, say so beside it. Leave out what is not for everyone who may get the page: keys, contracts, private notes.

### 3. Collect the real thing

- **Show what the product really shows.** Take screenshots of the running product and read words and numbers from its source. A mock-up or a number from memory makes the person review something that does not exist. (Nothing built yet? Then draft screens are right, marked as drafts: see [flow.md](references/flow.md).)
- **Write a small collecting script** in the project (`tools/review/`) when there are more than about 20 things, or when the page will be made again. It reads the sources and writes `content.json`. Typing it by hand goes out of date at the first change. For an idea there is no source to read, so there you write it by hand.
- **Before and after** needs the old state. Take it from git, a backup, a folder with the old version, or the live version. Where there never was one, use `"src": null`: the page shows black and says "no picture".
- **Only the change may differ between the two.** The person switches from one to the other in the same place, and everything that moves looks like a change. Take both with the same program, and with the same window, data, language, clock, scroll position and moment of an animation. Take the old version again if its picture comes from another day. Then look at each pair yourself: what differs and is not your change? Never paste a part of one picture into the other.
- **Work quietly.** Screenshots without a window, no sound, a private copy of any database, no paid calls. If the project has its own screenshot tool or Playwright, use that. Otherwise:

  | What | How (all fields: top of the file) |
  |---|---|
  | A web page | `node SKILL/scripts/shots.ts review/shots.json` |
  | An app in the iOS Simulator or Android Emulator | `node SKILL/scripts/phone.ts review/phone.json`. It installs the app, opens each screen, and leaves the simulator as it was. Use a simulator of your own when others are running, and never a real phone unless the person names it |
  | An action: a jump, a swipe, paying | `films` in either file: web pages take steps (tap, type, key, scroll), apps take a command that drives them, or you use the app while it films |

- **Film what moves, photograph what stands still.** A film of 3 to 15 seconds for one action, in `videos` of its thing, beside the pictures. A film is kept until you say `--again <id>`, because no two recordings are the same: do that when the action has changed, and only then.
- **A decision about motion needs films, before and after.** An animation, a transition, a jump: nobody can judge them from a picture. Before you change it, put the film of now aside with `--before <id>`; after the change, film it with `--again <id>`. In `videos`, label them "Before" and "After": they stand side by side and play together, also slowly. A question gives each option its own film (`"A": {"text": "…", "video": "a.mp4"}`). Is it changed already? Run the old version from git in a folder of its own and film that. If it can't be filmed any more, say so on the page: `{"label": "Before", "src": null, "why": "…"}`.
- **Use the product while you are there.** Press the main button, fill in the form, compare the numbers in old and new. A form that sends nothing or a price that has changed matters more than a color, and no screenshot shows it.
- **Leave out secrets and private data.** Use test accounts in screenshots: the page may be sent on.

### 4. Write the content

`review/content.json`, in the format of [references/format.md](references/format.md). Read that file before writing. The shortest useful page:

```json
{"project": "Pond Hop", "theme": {"accent": "#e0a530"}, "parts": [
  {"id": "decide", "name": "Decide", "group": "Your turn", "say": "Questions only you can answer.", "items": [
    {"id": "D1", "name": "How hard should level 3 be?", "text": "Now: 6 hops. The shortest way takes 5.",
     "options": {"A": "Keep 6 hops", "B": "Give 7 hops"}, "advice": "B", "why": "The heron is new here."}]},
  {"id": "new", "name": "What I changed", "group": "Your turn", "say": "Tick what is good.", "items": [
    {"id": "N1", "name": "Puddle Frog", "tick": true,
     "pics": [{"label": "Before", "src": "art/old/frog.png"}, {"label": "After", "src": "art/frog.png"}]}]}]}
```

What makes a page easy to answer:

- **Ask only what the person must decide.** If you can find it out, do. If there is an obvious default in work that is yours to do, take it and list it with a tick.
- **Only ask what is open.** A repair with one sensible answer is no question: do it, and show it under *What I changed*. A question has two or more options that you would really build, and "yes, do it" against "leave it" is only one when leaving it is a good choice too.
- **A question stands on its own**: how it is now, what each option leads to, your advice and why. The person can take your advice for all open questions with one press, so leave `advice` out where you have no real opinion. Someone who opens the page next week has forgotten this chat.
- **Show options as pictures** when they are about looks. **Each answer is shown once:** begin the label of every picture, film and sound of an answer with its letter (`"A: on the phone"`, `"Now: on the phone"`), and it stands in the card of that answer instead of above all of them. You can draft one without touching the project: change the page's style in `run` of `shots.json`.
- **Repair only your own work.** If something is broken in what the user made, put it on the page with a drafted fix, and let them decide. Otherwise "new" shows something they have not made.
- **Short, plain words**, in the language the user writes in. No file names, no internal terms.
- **Say what is wrong and what you did not check.** A flaw you noticed belongs on the page next to the thing it is about.
- **A code alone says nothing.** The page shows the name of a thing instead of a code it knows (`D3`), and a click says what it is or was. For a code from an older list, write what was decided, or say it once in `past` ([format](references/format.md#what-is-no-longer-on-the-page)). The builder stops at a code that nobody could understand.
- **Say when a decision was overruled.** "You decided this in D3" is wrong once the person asked for something else: put the change in `past` with `later`.
- **Ids are for ever.** `D3` in a pasted text must mean the same question next month. A new question or tick gets the next free number (`D4`, `N7`). The builder keeps the used ones in `used-numbers.json`. For other things take ids from the project (a level, a route, a text key), not positions in a list.

### 5. Build, check, look

```bash
node SKILL/scripts/build.ts review/content.json
node SKILL/scripts/check.ts review/human-review.html <folder for pictures>
```

The builder stops at mistakes and prints "look at:" for things that are probably wrong, such as a dead end in a flow. The check uses the page like a person at desktop and phone width. Its pictures show every part from top to bottom. Open them yourself: a check does not see that a screenshot shows a loading spinner or the wrong language.

`review/human-review.html` and screenshots are large and can be made again, so keep them out of git unless the project does otherwise. Keep `content.json` or its script, `used-numbers.json`, `approved.json`, `shown.json`, `rounds/` and `kept/`: they are the memory of what the person said. `review/.live/` keeps itself out of git.

### 6. Hand it over

Say what is on it in a few lines and how many things wait for an answer. **Always offer Send first**: the person presses one button and you have the answer. Tell them so: "Comment on anything, then press Send. It comes straight to me."

**With Send**, whenever the person sits at the computer you work on:

```bash
node SKILL/scripts/serve.ts review/content.json --open
```

It prints an address that only this computer can open, waits until the person presses **Send**, saves the answer as the next round, prints it, and ends. Give the person that address, whole: with it the page has **Send**. Without the part after `?` it still opens, and has **Copy all** instead.

- **Your tool wakes you when a command ends** (Claude Code: run it in the background): start it, give the address, end your turn. When it ends, **start it again in the background at once, before you work on the answer.** People press Send more than once, and go on with the page while you work: when nothing waits, what they send is saved but nobody tells you. Then go on with [When the answer comes back](#when-the-answer-comes-back). The round is saved already.
- **It does not** (Codex and most others): either wait in the foreground, with `--minutes 9` if your commands have a time limit, and run it again when nothing was sent, or end your turn and ask the person to write "sent" here. Then run it once more: it finds what was sent.
- **Only one agent listens to a page.** Two would both start on the same answer. If you have helpers (subagents), you listen, and they don't. **"NOT LISTENING"** means that a command waits already. Is it your own, from before? Leave it. Otherwise another agent has the page: work on what you were asked to, don't start the command again, and tell the person. Only when the person wants you to listen instead, add `--take-over`: the other command ends and says why. Did yours end with "has taken over"? Then don't start it again.
- **"NOT READ YET"** at the end of `build.ts`, `check.ts` or `answer.ts` means that the person sent something while nothing was waiting. Run `serve.ts` once: it saves and prints all of it. Do that before you go on.
- Leave the server running between rounds. After you build, the open page says that the next round is ready, and changes when the person presses **Show it** or comes back to it. It never changes while they look. What the person has written and not sent yet is kept in the project.

**As a file**, only when they are somewhere else, or you can't start a server. The page is the same: give the link to `review/human-review.html`. They choose and comment, press **Copy all**, paste the text here, and press **Clear**. Answers are kept in the browser they were written in.

Do not publish the page anywhere unless the user asks.

## Keeping the page up to date

A page that shows last week's product makes the person review things that are gone. Once a project has a page, updating it is part of every piece of work that changes something a person can see, hear or read, also when nobody mentions the page:

1. **Add the change** under *What I changed*, with a new number, a tick and one plain line. A change that was asked for on the page needs no such entry: say it with `--did`.
2. **Bring the rest along**: new screenshots of what you touched, the guide, numbers, plans, decisions and documents that no longer fit.
3. **Build and check.** The builder also says which new pictures, sounds and documents are not on the page yet. Answers the person has not sent yet stay. A page that was opened with `serve.ts` offers the new one by itself. Otherwise ask them to reload it.

Do this once when a piece of work is finished, not after each edit.

**Make it one command.** `review/refresh.mjs` (from `setup.ts --write`) takes the pictures and builds. With your own collecting script, name it `review/make.ts` and it runs first. If the project keeps its tools elsewhere, write the command there. Then the next agent does not have to find out how.

**Let the next chat know.** Other chats and agents don't read this file by themselves. Offer once to add this to the project's `AGENTS.md` (`CLAUDE.md` for Claude Code), and write it only after a yes:

```
The review page is review/human-review.html. When a piece of work changes something a person can see,
hear or read, add it to the page under "What I changed" and run: node review/refresh.mjs
When a text beginning "…: my review" is pasted, use the human-review-loop skill.
```

`build.ts review/content.json --check` says whether the page is older than its content. It can't see that the product has changed since the screenshots were taken: for that, compare the date on the page with the latest commits.

## When the answer comes back

It came through **Send** (`serve.ts` printed it, and has saved it as a round already) or was pasted. It looks like this:

```
Pond Hop: my review
(round 1, page 7f3a91 of 29 December 2026, 21:54)

Decided:
- D1 → B: Give 7 hops (How hard should level 3 be?)
   My comment: only for beginners

Please change:
1. [C-frog] Creatures: Puddle Frog / กบแอ่งน้ำ
   About: Picture
   → too sad
   → At 25% from the left, 40% from the top of "After": eyes too close

Looks good, Creatures (2 of 4): C-newt C-heron

Not answered yet, so not a yes: C-beetle
```

It can also have "Anything else:" (about the whole project), "About things that are no longer on the page:", and "Written before the last change, so maybe done already:", where you look first whether it still applies.

**Came it through Send? Start `serve.ts` again first**, so that the next Send reaches you while you work. If it ends in the middle of your work, read what came: it may change what you are doing. Add it to your list, start the command again, and go on.

**Before you change anything**, save a pasted text exactly as it is, and let the script keep it (after Send this is done):

```bash
node SKILL/scripts/answer.ts review/content.json review/answer.txt
```

This makes it a round (`review/rounds/1.json`), remembers what each approved thing looked like, and copies the pictures of now to `review/kept/`. New screenshots overwrite the old ones, so afterwards it is too late. It prints what is to do. Read its "look at:" lines: a yes to a page that is out of date is not saved, and a line it could not place is yours to read.

**Then carry it out:**

1. **Find each thing by its id** in the content or its script, not by its name.
2. **For a spot in a picture**, open that picture and look there. A spot is roughly right: take the nearest thing that fits the words.
3. **A comment beats the option or the tick.** "B, only for beginners" is not plain B.
4. **Do all of it.** If the same thing appears elsewhere (one frog in three levels), change it there too and say so. If the project can't do exactly what was asked, do the nearest thing that works and say what is different.
5. **What is not in the text is not a yes.** It stays open.
6. **Don't ask back what was just answered.** A clear comment or a choice on the page is the order to do it: do it, without "shall I?" and without a new question about it. Ask only where a comment can't be understood or two of them contradict each other. A choice is a yes to that option as it was described. Anything beyond it, such as publishing, spending money or deleting, still needs its own yes.
7. **When a comment can be met in more than one way**, and it is a matter of taste ("too sad", "make it more fun"), one try is a guess that costs the person another round. Make two or three real versions and let them choose: give the same thing `options`, each with its picture, film or sound, and your `advice`. Build them from what the person has said and chosen so far (*Decisions*, `review/rounds/`): keep what they liked, change what they did not, and make the versions differ in the one point that is open. Is a question of its own clearer? Then link it with `--see`: the comment is shown and answered there. Never offer one version alone, one that was turned down before, or one you would not build.
8. **When something is asked for the second time**, your first understanding was wrong. Go back to the last good state (`review/kept/`), write down how you understand it now, and only then try again. Here versions to choose from are nearly always better than one more guess.

**Say what you did**, one line for each thing, in words the person understands:

```bash
node SKILL/scripts/answer.ts review/content.json --did C-frog "Its eyes are further apart" --did D1 "7 hops, for beginners only" --see D1 L3 --not-done L2 "The engine can't do this" --unchecked "Sound on a phone"
```

`--see` names the thing on the page where the result of a decision can be seen. If the thing comes back, all pictures, films and sounds of that result stand beside the person's own words, so name the one thing that shows it and nothing else. `--not-done` is honest and welcome. **The person is not asked twice.** What they chose, and comments on words and numbers that you carried out, are only listed on the start page as "done as you asked", and close with their next answer if they say nothing against it. Only what they have to judge comes back, with the last comment, what you did, and both pictures with a ring where they pointed: a picture, sound or film they have not seen yet, what was not done, what they ask for the second time, and what shows no change (say with `--see` where it can be seen). **One subject waits once.** When a comment leads to a new question or a new thing on the page, name it with `--see P11 M37`: the page shows the comment, what you did and the question as one card, and one answer closes both. The builder says when two things look like the same subject and are not linked. Did you have to guess what a comment means? `--look C-frog` brings it back too. Write the line for `--did` so that it answers the comment by itself: what is different now, and what else changed because of it. It stands first; the `text` of the thing is folded away when it is long.

**Then update the page:**

- An answered question leaves the content. The page still shows what you made of it, and the builder keeps it under *Decisions*.
- Bring the parts to look up, the plans and the documents up to date as well, if your changes touched them.
- Leave everything else in, with its id and its words. Do not remove a `tick`, and do not reword what was approved: the builder knows what is approved, folds it away while it stays the same, and asks again when it changes.
- Pictures of before come from the round by themselves. Only show the thing as it is now.
- Build. For each "the person approved this, and it has changed": if you did not mean to, put it back. If you did, say why with `--also ID "why"`. **Never build again with a new `print` or a new id to make such a line go away.**
- Check, look.

**Report by id** what is done, what is not and why, what else changed that was approved, and what you did not test. Then hand the page over again: see that `serve.ts` is waiting for the next Send, or give the link and ask the user to press **Clear** if they have not yet. In a new chat, `answer.ts review/content.json` without anything else says what is still open.
