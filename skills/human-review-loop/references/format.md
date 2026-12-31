# The content file

`review/content.json`. All paths are relative to it. The builder refuses fields it does not know, so a typing mistake does not pass silently. A key that starts with `_` is a note for you and is ignored.

## Page

| Field | |
|---|---|
| `project` | Name. The copied text begins with it. Required |
| `parts` | List of parts. Required |
| `id` | Under this name the browser keeps the answers. Never change it. Default: from `project` |
| `title`, `intro` | Default: "<project>: review" and one line on how the page works |
| `lang`, `lang2` | Language codes of the page and of the second language (`name2`, `text2`), such as `en` and `th` |
| `theme` | `{"accent": "#1f5a3d", "mode": "light" or "dark", "font": "path.woff2"}`. Take the color from the project, or choose one that suits it. Without `mode` the page follows the system. The font is for headings only; a list of fonts works too, such as one for each script |
| `leftOut` | What is not on the page, and why: `[{"what": "The old sketches", "why": "Replaced in May", "files": ["art/old"]}]`. The start page shows it under "Not on this page". See [What is missing](#what-is-missing) |
| `past` | What texts name by a code that is not on the page any more. See [What is no longer on the page](#what-is-no-longer-on-the-page) |
| `maxSide`, `quality` | Longest side of a picture in pixels (1600) and its quality (60). Lower them when the page is over 25 MB |

## Part and section

A part is one entry in the menu: `id`, `name`, `group` (heading in the menu), `say` (one line about it), and either `items` or `sections`. Sections are inside a part, each with `id`, `name`, `intro` and `items`. Use them for more than about 40 things. Up to six show as tabs, more as a list with a search. A part can also have `holds`: see [What is missing](#what-is-missing).

These work on a section, or on a part without sections:

| Field | |
|---|---|
| `layout` | `"grid"` for many small things with pictures, `"tree"` for generations. See below. Default: a list |
| `cols` | Makes a table: `["Key", "English", "ไทย"]`. Each item then has `cells`. `colLangs` gives each column's language |
| `flow` | `true` makes a map of the items. With `file` it makes a map of every flow chart in that document. See [Flow](#flow) |
| `seen` | In a table of texts: what can be read on each picture, `"shots/words.json"` or a list of such files. Every text then stands beside a picture of its screen, by itself. See [Texts](#texts) |
| `maxSide` | The same as for the page, for this section only. 400 is enough for cards and icons |
| `file` | A Markdown file. Each `## ` chapter becomes an item that can be commented on |

## Item

Every item gets a Comment button. Only `id` and `name` are required (in a table: `id` and `cells`).

| Field | |
|---|---|
| `id` | Letters, digits and `. _ - + ~`. Unique on the page, and the same for ever. It is shown at the right of the item, so a text may say "see G2": the page shows the name of that thing instead, and a click says what it is or what was decided, and leads there and back. Works for ids with a digit (`G2`, `level-3`) or a capital and a hyphen (`C-gull`), not inside documents that come from a `file`. For anything older, say in words what it was, or use `past` |
| `name`, `name2` | Title, and the title in the second language |
| `text`, `text2`, `md` | One line; the same in the second language; or Markdown |
| `pics` | `[{"label": "Before", "src": "a.png"}, …]`. `"src": null` shows black. `"pixel": true` keeps pixel art sharp. `"back": "#efe6d2"` is the color behind a transparent picture. Click for large, click again to point at a spot. `"Before"` and `"After"` are a pair, and so are `"Before: Cart"` and `"After: Cart"`: they stand side by side, and in the large view a button changes one into the other in the same place. Other words? Give both the same `"pair": "Cart"`, each its own `"tag"`, and the new one `"now": 1`. In a question, begin the label of everything that shows an answer with its letter: `"A"`, `"B"`, and `"Now"` for how it is. It then stands in the card of that answer, and only there. Several places or states? `"Now: List"`, `"A: List"`, `"B: List"`, and the same words for each other one (`"A: Empty"`): the person switches all answers at once |
| `videos`, `sounds` | `[{"label": "Play", "src": "hop.wav"}]`. `"loop": true` for music. A film of 3 to 15 seconds is enough for one action (`films` in `scripts/shots.ts` and `scripts/phone.ts` makes them). Two films labeled "Before" and "After" stand side by side, with one button that plays both. With more than two, give those that belong together the same `"pair": "The card turns"`. No film? `"src": null` with `why`. In a question, the letter works here too (`"A: moving"`): the film plays in the place of the answer's picture, and the sound gets its button in the answer's card |
| `facts` | `[["Cost", 3], ["Health", 5]]` |
| `colors` | A palette: `[["Sea", "#2b7fa3"], ["Sand", "#ffe27a"]]`. Read it from the theme file, do not pick it from a screenshot |
| `links` | `[{"label": "Open the page", "href": "http://localhost:3000/cart"}]`. A path to a file works too, as long as the page stays where it is |
| `tick` | `true` adds "Looks good" and counts the item as open until it is ticked or commented on |
| `options`, `advice`, `why` | A question. `{"A": "text"}` or `{"A": {"text": "…", "pic": "a.png"}}`, your choice, and the reason. Where several questions are open, one press takes your advice for all of them. An option can have a `video` in the same way, for things that move |
| `about` | What a comment can be about: `["Picture", "Name", "Numbers"]` |
| `tag`, `tags` | A small note at the right; words to filter by |
| `at` | In a table: where this text stands on the picture above, in percent: `[left, top, width, height]`. The page draws a frame there with a number, and lights it up together with the text. See [Texts](#texts) |
| `head` | In a table: a heading above this row. `pics` of a row stand below it: the screen where these words are, for example |
| `from` | What this thing comes from: one id or a list. The parents may be in any part of the page. See Tree |
| `print` | Normally left out. When a text, a picture or an option of an item changes, the page forgets its tick or answer and marks its comments as old, and the builder asks again for what was approved. Set it to your own version (`"2"`) when a new screenshot differs without meaning, such as an animation |

## What is missing

`scripts/missing.ts review/content.json` compares the page with the project, and the builder prints the short form. It asks for: `guide`, `flow`, `screens`, `look`, `pictures`, `icons`, `words`, `sound`, `films`, `numbers`, `plans`, `decisions`, `documents`. It knows a part or section by its name, or by what is in it (a map, colors, sounds, films, a `file`). Pictures, sounds, films and documents are compared file by file. It also asks for flows that a document draws and the page does not, for steps without a picture, and for texts without their screen. For screens it only sees that there is a part, not whether every one is in it.

For each thing it names, do one of these:

| | |
|---|---|
| Put it on the page | Nearly always right |
| `"holds": "screens"` on the part, or a list | It is there, under another name |
| `leftOut` with `"part": "sound"` | The project has none, or it is not for this page. `why` says which |
| `leftOut` with `"files": ["art/old", "docs/contract.md"]` | These files or folders are not shown. Paths from the project's folder. For a sheet that is cut into single drawings on the page, too |
| `leftOut` with `"all": true` | The person asked for one thing only. Nothing else is looked for |

## Tree

For things that come from other things: evolutions, fusions, crafting, skill trees, versions of a design. Each tree has one column for each generation, with lines from parents to children. A click on a picture lights up its line and opens the thing in full beside the tree.

```json
{"id": "trees", "name": "Family trees", "layout": "tree", "gens": ["Eggs", "Young", "Grown"],
 "trees": ["newt", {"of": "toad", "note": "2 more to come", "tags": ["Not finished"]}],
 "items": [{"id": "newt-king", "name": "Newt King", "from": ["newt"], "tag": "with a crown", "tick": true, "pics": ["king.png"]}]}
```

- Say `from` on every child. The builder names parents that are missing and circles.
- `trees` lists the thing each tree is about, usually the one in the middle: the tree shows it, all it comes from, and all that comes from it. Without `trees`, everything that hangs together is one tree. Use the list when one parent has many children, or the tree becomes endless.
- Put the newest generation into `items` of the tree, and the others where they belong (*Creatures*, for example). They show up in the trees by themselves, and get a button that leads to all their trees.
- The last picture of a thing is shown in the tree, all of them beside it. A thing without a picture is a dashed box: say in `tag` why ("not painted yet"). `note` stands in the last column, for children that have no entry yet.
- Trees that are finished or need an answer go first. Up to five in a column fit on a screen.

## Flow

With `"flow": true` the items are steps:

```json
{"id": "F-pay", "name": "Add a card", "text": "One screen.", "kind": "step", "pics": ["shots/phone/pay.png"],
 "next": [{"to": "F-ride", "label": "Accepted"}, {"to": "F-declined", "label": "Declined"}]}
```

`kind` is `start`, `step`, `choice` or `end`. The builder names dead ends, choices with one way out, and steps that nothing leads to.

The map draws itself:

- **The first `next` is the normal path** and stays on one straight line. The others branch off below it. So put the way most people go first.
- Ways back are dashed.
- `next` may lead to a step in another section. The map then ends in a box "Go on: …" that opens the other map.
- A label has two lines of 14 characters.
- About six steps in a row fit on a computer screen. A longer map can be scrolled or shown whole. Make a section for each flow, and split one that is longer than about ten in a row.
- A step that many far-away steps lead to stretches the map. Give each its own `end` instead.

**Flows that are drawn already.** Many projects have flow charts in their documents (`` ```mermaid `` with `flowchart`). One part shows all of them, each as a map in a tab of its own, and they change when the document does:

```json
{"id": "flows", "name": "Flows", "flow": true, "file": "../docs/flows.md",
 "items": [{"id": "pay-from-a-link-C", "pics": ["shots/phone/pay.png"]}]}
```

A map has the id of its heading (`## 1. Pay from a link` becomes `pay-from-a-link`; inside `sections`, the id of the section comes first), and a step adds its letter in the chart. `items` gives such a step its picture, or plainer words. The builder says so when a step no longer exists.

## Texts

A text is easier to judge on its screen. `scripts/shots.ts` writes beside its pictures what can be read on each (`shots/words.json`), and a table with `"seen": "shots/words.json"` puts each text beside the picture that shows it. A frame marks its place there: the mouse, a tap or the keyboard on a text lights up its frame, and the other way round. What no picture shows stands at the end, under "Not on any picture yet": photograph those screens and states too, such as errors, empty lists and open menus. The builder says how many texts have their screen.

From the project's own tests, write the same file: `[{"pic": "phone/pay.png", "name": "Pay", "words": ["Pay now", "Total"], "at": [[5, 80, 90, 6], [5, 40, 20, 3]]}]`, with paths from that file. `at` is the place of each word on the picture, in percent: left, top, width, height. Without it there are no frames. In a Playwright test, take both from the page while it has the size of the picture (`WORDS` in `scripts/shots.ts` shows how). For apps in a simulator, write `words` from what you see, or do it yourself: `pics` and `head` on the first row of each picture, and `"at": [5, 80, 90, 6]` on every row that has a place there. Never paint frames or numbers into the picture: they can't light up, and every moved text would count as a changed picture.

The person can write the right text themselves with **Correct it**. Their answer then says `→ Español: "old" → "new"`: put in the new text exactly as written.

**Many small pictures.** More than eight things with a picture and a `tick` in one section stand as small pictures. The person taps what is wrong, and says yes to the rest at once, or looks at them one by one.

## What is no longer on the page

A text may name something older, such as a question from before the first page. Say once what it was, and its name stands in the text, with the rest behind a click:

```json
"past": [
  {"id": "Q7", "name": "How does the frog cross the road?", "answer": "In one long hop", "when": "3 May", "later": "In round 2 you asked for three short hops", "pic": "art/long-hop.png"},
  {"id": "D3", "later": "Replaced by D9"},
  {"id": "A4", "plain": true}
]
```

`name` is the question or thing in words, `answer` what the person chose, `text` what became of it, `later` what changed it since. Something that was asked or decided on these pages is known already, and needs no entry, or only `later`. `plain` means: this is no code, such as a paper size.

The builder stops at a code that nothing explains when the page counts in the same way (`N9` where there is an `N1`), and only names it when it may be something else.

## What the builder adds by itself

From the second round on (`scripts/answer.ts` saved an answer), nothing of this is written in the content:

- **The start page**: what waits for the person, one line for each kind, and one button that begins. Below it, everything to look up.
- **Your turn**, four pages in the menu, each only when it has something: *Questions*, *Done for you* (what was asked for and has to be judged: the last comment, what was done, and the old picture beside the new one), *Changed again* (approved, and different since) and *New to look at* (has a `tick`, and nobody has said anything yet). A ring with a number stands where the person pointed, and a tall picture shows only that part. The rounds before are folded under "Earlier", and a long text and other pictures under "More about this". The same things also stand in their own parts.
- **Done as you asked**, a folded list on the start page: choices and comments that were carried out and leave nothing to judge. They have no tick and count as answered. The next answer closes them, unless it says something against them. From then on they are guarded like approved things, with the tag "As you asked, …". A comment comes back under *Done for you* instead when its thing has a new picture, sound or film, when it was asked for before, when it was not done, when nothing has changed and no `--see` says where to look, or with `--look`.
- **One subject waits once.** When `--see` leads from a comment to a question or to something with a `tick` that still waits, the comment and what was done are shown there, and the answer to it closes both. Several comments can lead to the same thing. Only a thing that has a new picture, sound or film of its own waits beside the other one, unless that is a question. The builder names pairs that look like one subject (nearly the same name, or the same new picture) and have no `--see`.
- **A comment answered with versions**: give the thing itself `options`. It stands under *Questions*, with the comment above them.
- An approved thing that is unchanged loses its tick, gets the tag "Your yes, …" and is folded away in its part. It is counted.
- **Decisions**, a list of every question that was answered on these pages: the answer, what became of it, and when. It is a part of its own in the last group to look up. If the content has a part with the id `decisions`, the list becomes its first tab.
- An approved thing that is missing from the content comes back with its old picture, so that the person can say whether that is right.

What counts as a change: names, texts, numbers, colors, options, pictures, sounds, films. Not: advice, tags, links, the order, and the screen beside a text in a table. PNG pictures are compared by what can be seen, and other kinds too when there is a Chrome. A film that was recorded again counts as changed, because no two recordings are the same.

| File in `review/` | |
|---|---|
| `rounds/1.json` | One answer: the text, what was asked, what was done, how the person closed it |
| `approved.json` | What each approved thing looked like |
| `kept/` | The pictures, sounds and films of both |
| `shown.json` | What the last ten pages showed, so that a yes counts only for what was seen |
| `.live/` | Only with `serve.ts`: the draft of the person, and an answer that was sent and not saved yet. Not for git |
