"""What the person said and approved, kept in the project between two builds. Used by build.py and answer.py.
  review/rounds/1.json   one file for each answer: what was asked, what was done about it, and how the person closed it
  review/approved.json   what each approved thing looked like when the person said yes
  review/kept/           the pictures, sounds and films that belong to both, named after their content
  review/shown.json      what the last pages showed, so that a yes counts only for what the person really saw"""
import datetime, hashlib, io, json, re
from pathlib import Path

try:
    from PIL import Image, ImageChops
except Exception:
    Image = None
WORDS = {"name": "name", "name2": "second name", "text": "text", "text2": "second text", "html": "text", "facts": "numbers", "colors": "colors", "cells": "row", "options": "options"}
sha = lambda b, n=10: hashlib.sha1(b if isinstance(b, bytes) else b.encode()).hexdigest()[:n]
dump = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
today = lambda: datetime.date.today().isoformat()
items_of = lambda parts: [i for p in parts for s in p["sections"] for i in s["items"]]


def day(iso): d = datetime.date.fromisoformat(iso); return f"{d.day} {d:%B}"


def load(path, empty):
    if not path.is_file(): return empty
    try: return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e: raise SystemExit(f"WRONG: {path}: {e}. It holds what the person said, so repair it and do not delete it")


def save(path, x):
    path.parent.mkdir(parents=True, exist_ok=True); t = path.with_suffix(".new")
    t.write_text(json.dumps(x, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"); t.replace(path)


def rounds(base):
    files = sorted((f for f in (base / "rounds").glob("*.json") if f.stem.isdigit()), key=lambda f: int(f.stem))
    return [load(f, {}) for f in files]


def open_asks(all_rounds):
    """The newest ask about each thing that the person has not closed."""
    return {a["id"]: (r, a) for r in all_rounds for a in r["asks"] if not a.get("closed")}


# ---- what a thing looks like now
def raw_of(media, key): return media.jobs[key][1]


def sha_of(media, key):
    known = media.__dict__.setdefault("shas", {})
    if key not in known: known[key] = sha(core(raw_of(media, key)))
    return known[key]


def core(b):
    """An m4a or mp4 carries the time it was made. Only its sound and picture count, not the wrapping."""
    if b[4:8] != b"ftyp": return b
    at, found = 0, []
    while at + 8 <= len(b):
        size = int.from_bytes(b[at:at + 4], "big"); head = 8
        if size == 1: size, head = int.from_bytes(b[at + 8:at + 16], "big"), 16
        if size == 0: size = len(b) - at
        if size < head: return b
        if b[at + 4:at + 8] == b"mdat": found.append(b[at + head:at + size])
        at += size
    return b"".join(found) or b


def snapshot(i, media):
    """Everything a person judges about a thing. Not: advice, tags, whether it has a tick."""
    file = lambda x: {"label": x.get("label", ""), "sha": sha_of(media, x["src"]), "file": f'kept/{sha_of(media, x["src"])}{media.jobs[x["src"]][0].suffix}', **({"pixel": True} if x.get("pixel") else {})}
    s = {"words": {k: i[k] for k in WORDS if i.get(k) and k != "options"}}
    if i.get("options"): s["words"]["options"] = {k: o["text"] for k, o in i["options"].items()}
    for kind in ("pics", "sounds", "videos"):
        l = [file(x) for x in shown(i, kind)]
        if l: s[kind] = l
    if i.get("own"): s["own"] = i["print"]
    return json.loads(dump(s))


def shown(i, kind):
    """The files of a thing. The pictures of its options count too, under their letter."""
    more = [{**o["pic"], "label": k} for k, o in i.get("options", {}).items() if o.get("pic")] if kind == "pics" else []
    return [x for x in i.get(kind, []) + more if x.get("src")]


mark = lambda i, media: i["print"] if i.get("own") else sha(dump(snapshot(i, media)), 8)


def keep(i, media, base):
    """The snapshot, with copies of its files. New screenshots overwrite the old ones, so these are the only ones left."""
    s = snapshot(i, media); (base / "kept").mkdir(exist_ok=True)
    for x in shown(i, "pics") + shown(i, "sounds") + shown(i, "videos"):
        f, raw = media.jobs[x["src"]][:2]; to = base / f"kept/{sha_of(media, x['src'])}{f.suffix}"
        if not to.is_file(): to.write_bytes(raw)
    return s


def same_picture(a, b, base):
    """The same bytes, or pixels that nobody can tell apart. Without Pillow only the bytes count."""
    if a["sha"] == b["sha"]: return True
    old, new = base / a["file"], b.get("raw")
    if not Image or not old.is_file() or old.suffix == ".svg" or new is None: return False
    try:
        with Image.open(old) as x, Image.open(io.BytesIO(new)) as y:
            if x.size != y.size or getattr(x, "n_frames", 1) > 1 or getattr(y, "n_frames", 1) > 1: return False
            bands = ImageChops.difference(x.convert("RGBA").convert("RGBa"), y.convert("RGBA").convert("RGBa")).split(); far = bands[0]
            for band in bands[1:]: far = ImageChops.lighter(far, band)
            h = far.histogram(); n = sum(h[17:])  # Chrome draws a few edge pixels differently each time: at most 58 of 255 and 40 in a million, in 276 pairs
            return n <= 20 or not any(h[65:]) and n <= x.width * x.height / 10000
    except Exception: return False


def pictures(i, media): return [{"label": x.get("label", ""), "sha": sha_of(media, x["src"]), "raw": raw_of(media, x["src"])} for x in shown(i, "pics")]


def pairs(old, new, base):
    """The pictures of now that nobody has seen yet, each with the kept one it replaces.
    The last kept picture is the state that was judged; one before it with another label is an older state, such as "Before"."""
    out = []
    for n in new:
        same = [o for o in old if same_picture(o, n, base)]; twin = next((o for o in old if o["label"] == n["label"]), None)
        if old and old[-1] in same or twin and twin in same: continue
        if same and not twin and len(new) > 1: continue  # the older state under a new name
        out.append((twin or (old[-1] if old else None), n))
    return out


def differences(old, i, media, base):
    """What is no longer as it was: a list of names, and the old words."""
    if old.get("own") and i.get("own") and old["own"] == i["print"]: return [], []
    now, what, was = snapshot(i, media), [], []
    for k, name in WORDS.items():
        a, b = old["words"].get(k), now["words"].get(k)
        if a == b: continue
        if name not in what: what.append(name)
        if k in ("facts", "colors"): was += [f"{n}: {v}" for n, v in a or [] if [n, v] not in (b or [])]
        elif k == "cells": was += [str(x) for n, x in enumerate(a or []) if n >= len(b or []) or b[n] != x]
        elif isinstance(a, str) and k != "html": was.append(a if len(a) < 300 else a[:300] + "…")
    kept, new = old.get("pics", []), pictures(i, media); p = pairs(kept, new, base)
    if p or kept and not any(same_picture(kept[-1], n, base) for n in new): what.append("picture" if len(p) < 2 else "pictures")
    for kind, name in (("sounds", "sound"), ("videos", "film")):
        if sorted(x["sha"] for x in old.get(kind, [])) != sorted(x["sha"] for x in now.get(kind, [])): what.append(name)
    return what, was


# ---- putting it on the page
def side_by_side(i, old, label, media, base):
    """Shows the kept picture beside the one of now. The other pictures of the thing stay behind them."""
    p = pairs(old.get("pics", []), pictures(i, media), base)
    if not p or not i.get("pics"): return False
    changed, used, front = {n["sha"] for _, n in p}, set(), []
    for o, n in p:
        q = next((x for x in i["pics"] if x["src"] and x["label"] == n["label"]), None)
        if not q: continue
        more = f'{n["label"]}: ' if len(p) > 1 else ""
        if o: used.add(o["sha"]); front.append({**({"pixel": 1} if o.get("pixel") else {}), "label": more + label, "src": media.add(o["file"], i["id"]) if (base / o["file"]).is_file() else None})
        front.append({**q, "label": more + "now" if more else "Now", "now": 1})
    rest = [x for x in i["pics"] if x["src"] and sha_of(media, x["src"]) not in used | changed]
    i["pics"] = front + [x for x in rest if x["label"] not in {y["label"] for y in front}]; return True


def words_of(r, a): return {"round": r["round"], "words": a["said"], "did": a.get("did", ""), **({"no": 1} if a.get("done") is False else {})}


def list_decisions(parts, done):
    """Everything the person has decided on these pages, newest first. A question leaves the page once it is answered, and here it stays."""
    log = {}
    for r in done:
        for a in r["asks"]:
            if a.get("decided"): log.pop(a["id"], None); log[a["id"]] = {"name": a.get("name") or a["id"], "said": [re.sub(r"^[A-Z]: ", "", a["said"][0])] + a["said"][1:], "date": a.get("date", r["date"])}
            elif a["id"] in log: log[a["id"]]["said"] += a["said"]
            else: continue
            log[a["id"]]["did"] = ("Not done: " if a.get("done") is False else "") + a["did"] if a.get("did") else "Nothing yet"
    if not log: return
    items = [{"id": "decided-" + k, "name": d["name"], "cells": [d["name"], "; ".join(x.rstrip(".") for x in d["said"]), d["did"], day(d["date"])], "print": sha(dump(d), 8)} for k, d in reversed(log.items())]
    new = {"id": "from-reviews", "name": "From your reviews", "cols": ["Question", "Your answer", "What became of it", "When"], "items": items}
    own = next((p for p in parts if p["id"] == "decisions"), None)
    if own:
        for s in own["sections"]:
            if s["name"] == own["name"]: s["name"] = "Before"
        own["sections"].insert(0, new); return
    quiet = [p["group"] for p in parts if not any(i.get("tick") or i.get("options") for s in p["sections"] for i in s["items"])]
    parts.append({"id": "decisions", "name": "Decisions", "group": quiet[-1] if quiet else "Behind it", "say": "What you have decided so far.", "sections": [new]})


def put_on_page(parts, media, base, warnings):
    """Marks what was approved, reopens what has changed since, and puts everything that waits for the person in front."""
    done = rounds(base); list_decisions(parts, done)
    yes, here = load(base / "approved.json", {}), {i["id"]: i for i in items_of(parts)}
    now = {k: mark(i, media) for k, i in here.items()}
    asks, first, asked, extra, quiet = open_asks(done), [], [], [], 0
    # a reason counts for changes after the last yes, not for ever
    also = {k: next((r["also"][k] for r in reversed(done) if r["round"] >= a["round"] and k in r.get("also", {})), "") for k, a in yes.items()}
    for k, a in yes.items():
        i = here.get(k)
        if k in asks: continue
        if not i:
            pics = [{"label": p["label"] or "You approved this", "src": media.add(p["file"], k), **({"pixel": 1} if p.get("pixel") else {})} for p in a.get("pics", [])[-1:] if (base / p["file"]).is_file()]
            i = {"id": k, "name": a["words"].get("name", k), "tick": True, "lost": {"round": a["round"], "gone": 1, "why": also[k]}, **({"pics": pics} if pics else {})}; extra.append(i); first.append(k)
            if not also[k]: warnings.append(f'{k}: the person approved "{i["name"]}" in round {a["round"]}, and it is not on the page any more. Bring it back, or say why with: answer.py ... --also {k} "why"')
            i["print"] = sha(dump(i), 8); continue
        what, was = differences(a, i, media, base)
        if not what:
            quiet += 1; i.pop("tick", None); i["yes"] = a["round"]
            if not i.get("tag"): i["tag"] = f'Your yes, {day(a["date"])}'
            continue
        i["tick"] = True; i["lost"] = {"round": a["round"], "what": what, "was": was, "why": also[k]}; first.append(k)
        side_by_side(i, a, "You approved this", media, base); i["print"] = sha(i["print"] + dump(i["lost"]), 8)
        kept = ", ".join(p["file"] for p in a.get("pics", [])[-1:])
        if not also[k]: warnings.append(f'{k}: the person approved this in round {a["round"]}, and it has changed since ({", ".join(what)}). Not on purpose? Put it back{" (review/" + kept + ")" if kept else ""}. On purpose? Say why with: answer.py ... --also {k} "why"')
    for k, (r, a) in asks.items():
        line = [words_of(x, b) for x in done for b in x["asks"] if b["id"] == k and x["round"] >= a.get("since", r["round"])]; i = here.get(k)
        if not a.get("did"): warnings.append(f'{k}: asked in round {r["round"]}, and nothing says what was done. answer.py ... --did {k} "what"')
        elif len(line) > 1: warnings.append(f"{k}: asked for {len(line)} times now. Before the next try, go back to the last good state and write down how you understand it")
        if not i:
            i = {"id": k, "name": a.get("name") or k}; extra.append(i)
            see = [here[x] for x in a.get("see", []) if x in here]; pics = [{**p, "label": x["name"]} for x in see for p in [next((p for p in reversed(x.get("pics", [])) if p["src"]), None)] if p]
            if pics: i["pics"] = pics
            i["print"] = sha(dump(i), 8)
        else:
            if i.get("options") and a.get("mark") == now[k]: warnings.append(f"{k}: answered in round {r['round']}, and still a question on the page. Take it out of the content")
            if a.get("was"):
                shown = side_by_side(i, a["was"], "When you wrote this", media, base)
                if a.get("did") and a.get("done") is not False and not shown and not differences(a["was"], i, media, base)[0]: warnings.append(f"{k}: you say it is done, and it still looks exactly as it did when the comment was written")
        if a.get("see"): i["see"] = [x for x in a["see"] if x in here]
        i["said"] = line
        if a.get("did"): i["tick"] = True
        i["print"] = sha(i["print"] + dump(line), 8); asked.append(k)
    asked.sort(key=lambda k: (asks[k][1].get("done") is not False, bool(asks[k][1].get("did"))))
    one = lambda n, a, b: f"{n} {a if n == 1 else b}"
    said = []
    if asked:
        no = sum(asks[k][1].get("done") is False for k in asked); wait = sum(not asks[k][1].get("did") for k in asked)
        said.append(f'You asked for {one(len(asked), "thing", "things")}: ' + ", ".join(x for x in (f"{len(asked) - no - wait} done", no and f"{no} not done", wait and f"{wait} still to do") if x) + ".")
    if first: said.append(f'{one(len(first), "thing", "things")} you approved {"has" if len(first) == 1 else "have"} changed since.')
    if quiet: said.append(f'{one(quiet, "thing", "things")} you approved {"is" if quiet == 1 else "are"} unchanged and folded away.')
    skipped = done[-1].get("unchecked") if done else ""
    if skipped: said.append(f"Not checked: {skipped.rstrip('.')}.")
    if first or asked:
        turn = next((p["group"] for p in parts if any(i.get("tick") or i.get("options") for s in p["sections"] for i in s["items"])), "Your turn")
        parts.insert(0, {"id": "this-round", "name": "Look here first", "group": turn, "say": "What you approved and has changed, and what you asked for.", "sections": [{"id": "all", "name": "Look here first", "items": extra, "refs": first + asked, "lost": len(first)}]})
    return {"round": (done[-1]["round"] if done else 0) + 1, "news": " ".join(said), "marks": {k: m for k, m in now.items() if here[k].get("tick")}}


def remember(base, code, marks):
    """The last ten pages. An answer names its page, so a yes to an old page is not taken for a yes to the new one."""
    old = load(base / "shown.json", {}); old.pop(code, None); old[code] = marks
    save(base / "shown.json", dict(list(old.items())[-10:]))
