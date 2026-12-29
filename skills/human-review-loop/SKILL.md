---
name: human-review-loop
description: 'Builds a review page, one HTML file where a person looks at everything in a project that needs a human eye (screens, art, before and after, words, sounds, numbers, flows, open decisions), and the project as it is now (design, all assets, plans, past decisions, documents), comments on anything, points at spots in pictures, and copies one text back into the chat. Works for any project, and is made for games, frontends and flow or UX design. Use it whenever the user wants to see, compare, approve or give feedback on many things at once, for example "show me all the images", "let me review the screens", "compare before and after", "a page where I can comment", "which of these designs", "map the user flow so I can check it", "human review", even if they do not say "review page". Also use it when the user pastes a text whose first line ends in "my review", with lines such as "Decided" and "Please change", because that is the answer from such a page. Not for code review of a diff or a pull request.'
license: MIT
compatibility: Python 3.9+. Node 22+ and Chrome, Chromium or Edge only for screenshots and the check. No packages, no network.
---

# Human review loop

Some things only a person can judge: whether a picture is good, a joke is funny, a flow makes sense. Asking about them one by one in a chat is slow, and a long list of files is worse. This skill puts all of it on one page. The person looks, chooses, ticks and comments, presses **Copy all**, and pastes one text into the chat. You act on that text.

It has three parts: **building the page**, **keeping it up to date**, and **acting on the answer**. If the user has pasted a text that begins with "…: my review", go to [When the answer comes back](#when-the-answer-comes-back).

For one or two pictures or a single question, skip the page and ask in the chat.

## Building the page

Scripts are in `scripts/` beside this file. Below, `SKILL` stands for the folder this file is in: use its full path, and run the commands from the project's folder. Needs Python 3.9 or newer (`python` instead of `python3` on Windows). Node 22 or newer and Chrome are only for screenshots and the check.

If Chrome can't start here, for example because your tools run in a sandbox, ask for permission to run it outside. If that isn't possible, take the screenshots with a browser tool you have, build the page all the same, and tell the user that the check did not run.

### 1. Find out what needs a human eye

Look at the project before you plan the page: its README and docs, what changed lately, what is unfinished, what you were unsure about in this conversation. If `review/content.json` or `tools/review/` exists, the page exists already: extend it, keep its ids, and first see how far it is behind ([Keeping the page up to date](#keeping-the-page-up-to-date)). If `review/rounds/` exists, run `answer.py review/content.json` to see what is still open.

Then read the guide that fits. Take from it what this project has, and leave out the rest:

| Project | Read |
|---|---|
| A game | [references/game.md](references/game.md) |
| A website, app or component library | [references/frontend.md](references/frontend.md) |
| A user flow, onboarding, checkout, service or dialogue tree | [references/flow.md](references/flow.md) |
| Anything else (documents, data, prompts, emails, print) | Use the parts below with that project's own things |

**Show the whole project**, unless the user asked for one thing only. What needs an answer comes first, but the project as it is now and what is behind it belong on the page too: a person decides better when they can look things up, and finds faults where nobody asked. If they named one thing, cover that and what depends on it.

### 2. Plan the parts

A page has three groups in its menu. This order matters, because it separates what waits for the person from what is only there to look up. Take the parts this project has:

| Group | Parts |
|---|---|
| **Your turn** | *Decide*: questions with options. Then things to tick, named after what they are: *What I changed* for your own work, *Old and new* when the user made the changes, *What I filled in* for things you assumed because nobody had said. Only this group counts as open |
| **The game as it is now** (or the app, the site) | *Guide*: how each part works, with a picture. *Screens*: every one. *Look*: the current design, with its `colors`, type, buttons and their states. *Assets*: every picture, icon and drawing, in sections by kind, and where each is used. *Words*, *Sound*, *Numbers*, *Flows* |
| **Behind the game** | *Plans*: where we are, what is next, what is missing. *Decisions*: what was decided, when and why. *Documents*: design, research, writing style |

Nothing in the last two groups has a tick, and everything in them can be commented on.

- **All means all.** Read the asset folders, routes, text files and design tokens with a script and say how many there are ("All 125 icons"). When you leave something out, say so on the page.
- **Decisions** made on this page collect in a part *Decisions* by themselves. For older ones, give a part the id `decisions` and fill it from the project's own log (`file`). Without a log, collect them from documents, commit messages and this chat. Where no reason was written down, say that. Never invent one.
- **Documents** go in with `file`, as they are. Where one no longer matches the project, say so beside it. Leave out what is not for everyone who may get the page: keys, contracts, private notes.

### 3. Collect the real thing

- **Show what the product really shows.** Take screenshots of the running product and read words and numbers from its source. A mock-up or a number from memory makes the person review something that does not exist. (Nothing built yet? Then draft screens are right, marked as drafts: see [flow.md](references/flow.md).)
- **Write a small collecting script** in the project (`tools/review/`) when there are more than about 20 things, or when the page will be made again. It reads the sources and writes `content.json`. Typing it by hand goes out of date at the first change. For an idea there is no source to read, so there you write it by hand.
- **Before and after** needs the old state. Take it from git, a backup, a folder with the old version, or the live version. Where there never was one, use `"src": null`: the page shows black and says "no picture".
- **Work quietly.** Screenshots without a window, no sound, a private copy of any database, no paid calls. `node SKILL/scripts/shots.mjs review/shots.json` does this for web pages (how: top of that file). If the project has its own screenshot tool or Playwright, use that.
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
- **A question stands on its own**: how it is now, what each option leads to, your advice and why. Someone who opens the page next week has forgotten this chat.
- **Show options as pictures** when they are about looks. You can draft one without touching the project: change the page's style in `run` of `shots.mjs`.
- **Repair only your own work.** If something is broken in what the user made, put it on the page with a drafted fix, and let them decide. Otherwise "new" shows something they have not made.
- **Short, plain words**, in the language the user writes in. No file names, no internal terms.
- **Say what is wrong and what you did not check.** A flaw you noticed belongs on the page next to the thing it is about.
- **Ids are for ever.** `D3` in a pasted text must mean the same question next month. A new question or tick gets the next free number (`D4`, `N7`). The builder keeps the used ones in `used-numbers.json`. For other things take ids from the project (a level, a route, a text key), not positions in a list.

### 5. Build, check, look

```bash
python3 SKILL/scripts/build.py review/content.json
node SKILL/scripts/check.mjs review/human-review.html <folder for pictures>
```

The builder stops at mistakes and prints "look at:" for things that are probably wrong, such as a dead end in a flow. The check uses the page like a person at desktop and phone width. Its pictures show every part from top to bottom. Open them yourself: a check does not see that a screenshot shows a loading spinner or the wrong language.

`review/human-review.html` and screenshots are large and can be made again, so keep them out of git unless the project does otherwise. Keep `content.json` or its script, `used-numbers.json`, `approved.json`, `shown.json`, `rounds/` and `kept/`: they are the memory of what the person said.

### 6. Hand it over

Give the link to the file and how to open it, what is on it in a few lines, how many things wait for an answer, and the way back: choose and comment, **Copy all**, paste here, **Clear**. Answers are kept in the browser they were written in. Do not publish the page anywhere unless the user asks.

## Keeping the page up to date

A page that shows last week's product makes the person review things that are gone. Once a project has a page, updating it is part of every piece of work that changes something a person can see, hear or read, also when nobody mentions the page:

1. **Add the change** under *What I changed*, with a new number, a tick and one plain line. A change that was asked for on the page needs no such entry: say it with `--did`.
2. **Bring the rest along**: new screenshots of what you touched, the guide, numbers, plans, decisions and documents that no longer fit.
3. **Build and check.** Answers the person has not sent yet stay in their browser. Ask them to reload the page.

Do this once when a piece of work is finished, not after each edit.

**Make it one command.** For a page that will live on, write `tools/review/refresh` in the project: collect, take screenshots, build, check. Then the next agent does not have to find out how.

**Let the next chat know.** Other chats and agents don't read this file by themselves. Offer once to add this to the project's `AGENTS.md` (`CLAUDE.md` for Claude Code), and write it only after a yes:

```
The review page is review/human-review.html. When a piece of work changes something a person can see,
hear or read, add it to the page under "What I changed" and run tools/review/refresh.
When a text beginning "…: my review" is pasted, use the human-review-loop skill.
```

`build.py review/content.json --check` says whether the page is older than its content. It can't see that the product has changed since the screenshots were taken: for that, compare the date on the page with the latest commits.

## When the answer comes back

The text looks like this:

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

**Before you change anything**, save the text exactly as it was pasted, and let the script keep it:

```bash
python3 SKILL/scripts/answer.py review/content.json review/answer.txt
```

This makes it a round (`review/rounds/1.json`), remembers what each approved thing looked like, and copies the pictures of now to `review/kept/`. New screenshots overwrite the old ones, so afterwards it is too late. It prints what is to do. Read its "look at:" lines: a yes to a page that is out of date is not saved, and a line it could not place is yours to read.

**Then carry it out:**

1. **Find each thing by its id** in the content or its script, not by its name.
2. **For a spot in a picture**, open that picture and look there. A spot is roughly right: take the nearest thing that fits the words.
3. **A comment beats the option or the tick.** "B, only for beginners" is not plain B.
4. **Do all of it.** If the same thing appears elsewhere (one frog in three levels), change it there too and say so. If the project can't do exactly what was asked, do the nearest thing that works and say what is different.
5. **What is not in the text is not a yes.** It stays open.
6. **Ask only where a comment can't be understood** or two of them contradict each other. A choice on the page is a yes to that option as it was described. Anything beyond it, such as publishing, spending money or deleting, still needs its own yes.
7. **When something is asked for the second time**, your first understanding was wrong. Go back to the last good state (`review/kept/`), write down how you understand it now, and only then try again.

**Say what you did**, one line for each thing, in words the person understands:

```bash
python3 SKILL/scripts/answer.py review/content.json --did C-frog "Its eyes are further apart" --did D1 "7 hops, for beginners only" --see D1 L3 --not-done L2 "The engine can't do this" --unchecked "Sound on a phone"
```

`--see` names the thing on the page where the result of a decision can be seen. `--not-done` is honest and welcome. **You never close anything yourself**: the page shows "You said" beside "I did" with both pictures, and only the person's "Looks good" closes it.

**Then update the page:**

- An answered question leaves the content. The page still shows what you made of it, and the builder keeps it under *Decisions*.
- Bring the parts to look up, the plans and the documents up to date as well, if your changes touched them.
- Leave everything else in, with its id and its words. Do not remove a `tick`, and do not reword what was approved: the builder knows what is approved, folds it away while it stays the same, and asks again when it changes.
- Pictures of before come from the round by themselves. Only show the thing as it is now.
- Build. For each "the person approved this, and it has changed": if you did not mean to, put it back. If you did, say why with `--also ID "why"`. **Never build again with a new `print` or a new id to make such a line go away.**
- Check, look.

**Report by id** what is done, what is not and why, what else changed that was approved, and what you did not test. Give the link again, and ask the user to press **Clear** if they have not yet. In a new chat, `answer.py review/content.json` without anything else says what is still open.
