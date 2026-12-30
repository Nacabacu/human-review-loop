# A game

What usually needs a person: whether it looks right, sounds right, reads well and feels fair. Bots and tests can't tell.

| Part | What to show | Where it comes from |
|---|---|---|
| Decide | Rules, difficulty, direction, names | Open questions, your own doubts |
| What I changed | Every visible change since the last review | Git log, release notes |
| Assets | Every picture in the game: characters, cards, items, places, icons, logo. A section for each kind, and where each is used. Before and after, with name and numbers. `layout: grid`, `tags` by family or world | The game's own data files |
| Generations | What evolves, fuses or is crafted into what. `layout: tree`, one tree for each thing in the middle | The rules in the source code |
| Screens | Every menu and state, in each language and shape (computer, tablet, phone) | A run that plays by itself and saves pictures |
| Words | Buttons, dialogue, item texts. A table with one column for each language, in story order, with who speaks | Translation files |
| Feel | Films of single actions: a jump, a hit, a card being played, winning. `videos`, with the numbers beside them (height, seconds) | `films` in `shots.json` or `phone.json`, or the engine's own movie writer |
| Sound | Music, effects, voices, to play. Say when each is heard | Sound folder |
| Numbers | Rules, prices, rewards, difficulty, win rates | Source code or balance tables |
| Guide | How each system works, with a picture, in the order a player meets it | Design document, checked against the code |
| Look | Palettes of the worlds (`colors`), fonts, frames, buttons | Theme and shader files |
| Plans | What is live, what is next, what is missing before launch | Roadmap, release notes |
| Decisions | What was decided and why | Decision log, documents, commit messages |
| Documents | Design, balance, writing style, playtests, research | `docs/`, each with `file` |

**Getting pictures**
- Most engines can run without a window and still save pictures, or export a web build that `shots.ts` can open. Godot's `--headless` draws nothing: export a copy for the web and open that in a windowless Chrome.
- A game on a phone: `phone.ts` films the iOS Simulator or the Android Emulator. The feel of a game (frame rate, touch) can only be judged on a real phone: say so.
- Never open windows or play sound on the user's computer without asking.
- Work on a copy of the client for changes made only for the pictures. Use a private server and an empty or copied save file.
- Wait until typing effects, fades and loading are over.
- What the game remembers (tries, coins, unlocked levels) changes the next picture. Use `"fresh": true` in `shots.json`, or a new save file for each.
- Catch states that are hard to reach: full hand, zero coins, very long names, defeat, first start.

**Worth knowing**
- Win rates from bots are from bots. Say so beside the number.
- Look for two things with the same name, texts that overflow in the longer language, and pictures that resemble each other too much. Put what you find on the page.
- For generated art, look at every picture yourself first and repair the bad ones (extra limbs, letters in the picture, wrong style). The person should judge taste, not find defects.
- Sound as mono AAC at 64 kbit/s and pictures at 400 to 800 pixels keep a page with hundreds of things under 25 MB.
