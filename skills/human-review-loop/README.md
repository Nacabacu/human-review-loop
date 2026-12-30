# Human review loop

**Your AI agent builds a lot, fast. This gives you one page to look at all of it, say what you think, and see that it listened.**

Your agent puts every screen, picture, sound, text, plan and open question on one page. You tick, choose and comment, and press **Send**. Your agent gets all of it directly and makes the changes. The next page shows what you said beside what was done, and warns you when something you approved has changed.

![A loop: your agent builds one page, you look at it and press Send, your agent makes the changes and builds the next page.](https://raw.githubusercontent.com/Nacabacu/human-review-loop/main/docs/diagram.svg)

## Install

As a plugin for Claude Code:

```
/plugin install human-review-loop --marketplace Nacabacu/human-review-loop
```

For any other agent: `npx skills add Nacabacu/human-review-loop`

## Start

Say it in your own words:

- "Set up human review in this project"
- "Let me review all the screens before we go on"
- "Show me before and after"
- "Which of these three designs?"

It needs Node 22.18 or newer. Pictures and films of websites need Chrome, Chromium or Edge. Pictures of apps need Xcode or the Android SDK.

## What it does on your computer

- **Files:** it writes to the `review/` folder of your project. It offers to add three lines to `AGENTS.md` or `CLAUDE.md`, so that new chats keep the page up to date.
- **Looking for gaps:** it reads the names of your project's files and its documents, to tell your agent what the page does not show yet.
- **Send:** a small server shows the page at `127.0.0.1`. Only your computer can reach it, and only with the key in the address.
- **Pictures and films:** it starts Chrome without a window and without sound, and opens the addresses that your agent lists, usually your own project. For apps it uses `xcrun simctl` or `adb` with a simulator or emulator. A real iPhone is never touched, and an Android phone only when it is named in that list.
- **Commands:** when a project's list of app screens names a command, such as a test that taps through the app, it runs that command.
- **Network:** there is no account and no tracking, and it installs no packages. The scripts send nothing to us or to anyone else. What you send goes to your agent, like anything you write in the chat.

`assets/page.js` is the finished form of the page, made from the readable source in [`page/src`](https://github.com/Nacabacu/human-review-loop/tree/main/page/src).

More, with pictures and examples: [github.com/Nacabacu/human-review-loop](https://github.com/Nacabacu/human-review-loop)
