#!/usr/bin/env python3
"""Keeps what the person said, and what was done about it. Run it with the pasted text BEFORE you change anything:
  python3 answer.py review/content.json answer.txt      saves the text as the next round (or from standard input: "-")
Then, while you work, for each thing the person asked for:
  python3 answer.py review/content.json --did C-frog "Its eyes are further apart"
  python3 answer.py review/content.json --not-done L2 "The engine can't do this. The nearest thing would be ..."
  python3 answer.py review/content.json --see D1 L3                   the result of D1 can be seen at L3
  python3 answer.py review/content.json --also L1 "Same frog here"    why a thing changed that nobody asked for
  python3 answer.py review/content.json --unchecked "Sound on a phone"
All of these can be given more than once in one call. Without any of them it says what is still open.
Only the person closes a thing, by "Looks good" in the next text. There is no command for it."""
import argparse, json, re, sys
from pathlib import Path
sys.dont_write_bytecode = True
import build, rounds

HEAD = re.compile(r"(Decided:|Please change:|Written before the last change, so maybe done already:|Anything else:|About things that are no longer on the page:|Looks good, .*\(\d+ of \d+\): .*|Not answered yet, so not a yes: .*)\s*$")
ID = r"([A-Za-z0-9][\w.\-+~]*)"


def parse(text):
    """The copied text as data. Lines that fit nowhere are returned too, so that nothing the person wrote is lost."""
    r = {"code": "", "page": "", "asks": [], "good": [], "lost": []}; kind, cur = "", None
    for line in text.replace("\r", "").split("\n"):
        x = line.strip(); h = HEAD.match(line)
        m = re.match(r"\((?:round \d+, )?page (?:([0-9a-f]{6}) )?of (.*)\)$", x)
        if m and not kind: r["code"], r["page"] = m[1] or "", m[2]; continue
        if re.search(r": my review$", x) and not kind: continue
        if h:
            kind, cur = x.split(",")[0].rstrip(":").split(":")[0], None
            if kind == "Looks good": r["good"] += h[0].rsplit("): ", 1)[1].split()
            if kind == "Anything else": cur = {"id": "any", "name": "About the whole project", "said": []}; r["asks"].append(cur)
            continue
        new = {"Decided": rf"- {ID} → ([A-Z]: .*)$", "Please change": rf"\d+\. \[{ID}\] (.*)$", "Written before the last change": rf"- \[{ID}\] (.*)$", "About things that are no longer on the page": rf"- \[{ID}\] → (.*)$"}.get(kind)
        m = re.match(new, line) if new else None
        if m:
            cur = {"id": m[1], "name": "", "said": []}; r["asks"].append(cur)
            if kind == "Decided":
                q = re.match(r"(.*) \((.*)\)$", m[2]); cur.update(name=q[2] if q else m[1], decided=m[2][0], line=m[2], said=[q[1] if q else m[2]])
            elif kind.startswith("About"): cur.update(name=m[1], said=[m[2]])
            else: cur["name"] = m[2].replace(" (good apart from this)", ""); cur["name"] = re.sub(r" \(still not right, asked in round \d+\)$", "", cur["name"])
            if kind.startswith("Written"): cur["late"] = True
        elif cur is not None and (x or cur["said"]):
            y = re.sub(r"^(→|My comment:)\s*", "", x)
            if y != x or not cur["said"] or x.startswith("About: ") or cur["said"][-1].startswith("About: "): cur["said"].append(y)
            else: cur["said"][-1] += "\n" + y
        elif x: r["lost"].append(x)
    for a in r["asks"]: a["said"] = [w.strip() for w in a["said"] if w.strip()]
    return r


def read(path):
    base = path.resolve().parent
    try: content = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as e: sys.exit(f"{path}: {e}")
    media = build.Media(base, content.get("maxSide", 1600), content.get("quality", 60)); parts = build.read(content, base, media)
    if build.errors: sys.exit("\n".join("WRONG: " + e for e in build.errors) + "\nNothing was saved. Repair the content first, then run this again")
    return base, media, {i["id"]: i for i in rounds.items_of(parts)}


def take(path, text):
    base, media, here = read(path); r, done = parse(text), rounds.rounds(base)
    if not r["asks"] and not r["good"]: sys.exit("This is not the text of a review page: it has no answers in it. Nothing was saved")
    flat = " ".join(text.split())
    for d in done:
        if " ".join(d["text"].split()) == flat: print(f'This text is already saved as round {d["round"]}. Nothing was changed'); return status(base)
    n, yes, asks = (done[-1]["round"] if done else 0) + 1, rounds.load(base / "approved.json", {}), rounds.open_asks(done)
    marks = rounds.load(base / "shown.json", {}).get(r["code"]); today, notes, new, good = rounds.today(), [], [], []
    if not r["code"]: notes.append("the text does not name its page, so what is approved is taken from how things are now")
    elif marks is None: notes.append("the text comes from a page that is not remembered here, so nothing in it is saved as approved. Build again and ask the person to look once more")
    def close(k, how):
        if k in asks: asks[k][1]["closed"] = {"how": how, "round": n, "date": today}
    for a in r["asks"]:
        k = a["id"]
        if k == "any": k = a["id"] = f"any-{n}"
        if a.pop("late", False):
            if any(b["id"] == k and b["said"] == a["said"] for d in done for b in d["asks"]): continue  # an old comment that was never cleared
            a["late"] = True
        i, line = here.get(k, {}), a.pop("line", "")
        if line.endswith(f'({i.get("name")})'): a["name"] = i["name"]; a["said"][0] = line[:-len(i["name"]) - 3]  # a name can have brackets of its own
        was = asks.get(k)
        if was: a["since"] = was[1].get("since", was[0]["round"]); a["name"] = was[1].get("name") or a["name"]; close(k, "asked again")
        if k in here: a["was"] = rounds.keep(here[k], media, base); a["mark"] = rounds.mark(here[k], media)
        if k in yes: a["approved"] = yes.pop(k)  # a comment is stronger than an old yes. The approved state stays here, in case it should come back
        new.append(a)
    for k in r["good"]:
        if k in {a["id"] for a in new}: continue
        if k in here:
            if r["code"] and (marks or {}).get(k) != rounds.mark(here[k], media):
                if marks is not None: notes.append(f"{k} is not as it was on the page the person saw, so its yes is not saved. It stays open")
                continue
            yes[k] = {**rounds.keep(here[k], media, base), "round": n, "date": today}
        elif k in asks: pass
        elif k in yes: yes.pop(k)  # the person agrees that it is gone
        else: notes.append(f"{k} is not on the page and nothing is known about it"); continue
        close(k, "accepted"); good.append(k)
    for x in r["lost"]: notes.append(f'could not place this line, so read it yourself: "{x}"')
    for d in done: rounds.save(base / f'rounds/{d["round"]}.json', d)
    rounds.save(base / f"rounds/{n}.json", {"round": n, "date": today, "page": r["page"], "asks": new, "good": good, "also": {}, "unchecked": "", "text": text.strip() + "\n"})
    rounds.save(base / "approved.json", yes)
    print(f"Round {n} is saved: {len(new)} asked for, {len(good)} approved. Pictures of before are kept, so you can start changing things")
    for x in notes: print("look at:", x)
    status(base)


def status(base):
    done = rounds.rounds(base); asks = rounds.open_asks(done)
    for k, (r, a) in asks.items():
        state = "waits for the person" if a.get("did") else "TO DO"
        print(f'{state}: {k} (round {r["round"]}, {a["name"]}): ' + " / ".join(w.replace("\n", " ") for w in a["said"]) + (f' → {"NOT DONE: " if a.get("done") is False else ""}{a["did"]}' if a.get("did") else ""))
    print(f'{len(asks)} open, {len(rounds.load(base / "approved.json", {}))} approved')


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("content", type=Path); p.add_argument("text", nargs="?", help="a file with the pasted text, or -")
    for f in ("--did", "--not-done", "--see", "--also"): p.add_argument(f, nargs=2, action="append", default=[], metavar=("ID", "OTHER" if f == "--see" else "WORDS"))
    p.add_argument("--unchecked", metavar="WORDS"); a = p.parse_args(); base = a.content.resolve().parent
    if a.text: return take(a.content, sys.stdin.read() if a.text == "-" else Path(a.text).read_text(encoding="utf-8"))
    done = rounds.rounds(base); asks = rounds.open_asks(done); work = a.did + a.not_done + a.see + a.also
    if (work or a.unchecked is not None) and not done: sys.exit("There is no round yet. Save the pasted text first")
    for k, _ in a.did + a.not_done + a.see:
        if k not in asks: sys.exit(f'{k} is not open. Open: {" ".join(asks) or "nothing"}. Nothing was saved')
    for k, w in a.did + a.not_done + a.also:
        if not w.strip(): sys.exit(f"{k}: say it in words. Nothing was saved")
    for k, w in a.did: asks[k][1].update(did=w, done=True)
    for k, w in a.not_done: asks[k][1].update(did=w, done=False)
    for k, w in a.see: asks[k][1]["see"] = list(dict.fromkeys(asks[k][1].get("see", []) + [w]))
    for k, w in a.also: done[-1]["also"][k] = w
    if a.unchecked is not None: done[-1]["unchecked"] = a.unchecked
    if work or a.unchecked is not None:
        for d in done: rounds.save(base / f'rounds/{d["round"]}.json', d)
    status(base)


if __name__ == "__main__": main()
