#!/usr/bin/env python3
"""Builds the review page: one HTML file with everything in it, from one content file.
  python3 build.py review/content.json                     writes review/human-review.html beside it
  python3 build.py review/content.json -o somewhere.html
  python3 build.py review/content.json --check             only checks the content, and whether the page is older than what it shows
The format is in references/format.md. Paths in the content file are relative to that file.
Needs only Python 3.9+. With Pillow, pictures become small AVIF or WebP files; without it they go in as they are."""
import argparse, base64, datetime, hashlib, html, io, json, mimetypes, os, re, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
sys.dont_write_bytecode = True
import rounds

ASSETS = Path(__file__).resolve().parent.parent / "assets"
try:
    from PIL import Image, features
    FORMAT = "AVIF" if features.check("avif") else "WEBP"
except Exception:
    Image = None
ITEM_KEYS = set("id name name2 text text2 md html tag tags pics videos sounds facts colors links options advice why tick about cells head kind next print auto from".split())
SECTION_KEYS = set("id name intro items cols colLangs layout flow file maxSide gens trees".split())
PART_KEYS = set("id name group say sections items cols colLangs layout flow file intro maxSide gens trees".split())
TOP_KEYS = set("project id title intro lang lang2 theme parts maxSide quality".split())
errors, warnings = [], []
sha = lambda b, n=8: hashlib.sha1(b if isinstance(b, bytes) else b.encode()).hexdigest()[:n]
dump = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":"))


# ---- the small part of Markdown that documents use
def inline(x):
    x = html.escape(x, True)
    x = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", x)
    x = re.sub(r"\[([^\]]+)\]\((https?://[^)\s]+)\)", r'<a href="\2" target="_blank" rel="noreferrer">\1</a>', x)
    x = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", x)
    x = re.sub(r"`([^`]+)`", r"<code>\1</code>", x)
    x = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", x)
    return re.sub(r"(?<![\w*])\*([^*\s][^*]*)\*(?![\w*])", r"<i>\1</i>", x)


def markdown(s):
    out, L, i = [], s.split("\n"), 0
    block = re.compile(r"^(#{1,6} |\s*([-*]|\d+\.) |\||```)")
    while i < len(L):
        x = L[i]
        if x.startswith("```"):
            j = i + 1
            while j < len(L) and not L[j].startswith("```"): j += 1
            out.append("<pre>" + html.escape("\n".join(L[i + 1:j])) + "</pre>"); i = j + 1
        elif x.startswith("    ") and x.strip() and not re.match(r"\s*([-*]|\d+\.) ", x):
            j = i
            while j < len(L) and (L[j].startswith("    ") or not L[j].strip()): j += 1
            out.append("<pre>" + html.escape("\n".join(y[4:] for y in L[i:j]).rstrip()) + "</pre>"); i = j
        elif x.startswith("|"):
            j = i
            while j < len(L) and L[j].startswith("|"): j += 1
            rows = [[inline(c.strip()) for c in re.split(r"(?<!\\)\|", y.strip().strip("|"))] for y in L[i:j]]
            head = len(rows) > 1 and all(re.fullmatch(r":?-+:?", c) for c in rows[1])
            tr = lambda r, t: "<tr>" + "".join(f"<{t}>{c}</{t}>" for c in r) + "</tr>"
            body = (tr(rows[0], "th") if any(rows[0]) else "") + "".join(tr(r, "td") for r in rows[2:]) if head else "".join(tr(r, "td") for r in rows)
            out.append('<div class="scroll"><table>' + body + "</table></div>"); i = j
        elif m := re.match(r"^#{1,6} (.+)", x):
            out.append(f"<h4>{inline(m[1])}</h4>"); i += 1
        elif re.match(r"^\s*([-*]|\d+\.) ", x):
            tag, items = "ol" if re.match(r"^\s*\d", x) else "ul", []
            while i < len(L) and L[i].strip() and not re.match(r"^(#{1,6} |\||```)", L[i]):
                m = re.match(r"^\s*([-*]|\d+\.) (.*)", L[i])
                if m: items.append(m[2])
                else: items[-1] += " " + L[i].strip()
                i += 1
            out.append(f"<{tag}>" + "".join(f"<li>{inline(y)}</li>" for y in items) + f"</{tag}>")
        elif x.strip():
            j = i + 1
            while j < len(L) and L[j].strip() and not block.match(L[j]): j += 1
            out.append("<p>" + inline(" ".join(L[i:j])) + "</p>"); i = j
        else: i += 1
    return "".join(out)


def chapters(pre, text):
    """A document becomes one item for each "## " heading, so that every chapter can have a comment."""
    text = re.sub(r"\A\s*# .*\n", "", text + "\n")
    bits, fenced, cur, items = [], False, ["Beginning", []], []
    for line in text.split("\n"):
        if line.startswith("```"): fenced = not fenced
        if line.startswith("## ") and not fenced: bits.append(cur); cur = [re.sub(r"[`*]", "", line[3:]).strip(), []]
        else: cur[1].append(line)
    seen = {}
    for name, lines in bits + [cur]:
        if not "\n".join(lines).strip(): continue
        seen[name] = seen.get(name, 0) + 1
        items.append({"id": f"{pre}-{sha(name + ('#%d' % seen[name] if seen[name] > 1 else ''), 5)}", "name": name, "md": "\n".join(lines), "auto": 1})
    return items


# ---- pictures, sounds, films
class Media:
    def __init__(self, base, side, quality):
        self.base, self.side, self.quality, self.jobs, self.info, self.out = base, side, quality, {}, {}, {}
        self.cache = Path(tempfile.gettempdir()) / "human-review-cache"; self.cache.mkdir(exist_ok=True)

    def add(self, src, where, pixel=False, side=0):
        f = (self.base / src).resolve()
        if not f.is_file(): errors.append(f"{where}: there is no file {src}"); return None
        raw = f.read_bytes(); side = side or self.side; key = sha(raw, 10) + ("p" if pixel else "") + (f"-{side}" if side != self.side else "")
        self.jobs[key] = (f, raw, pixel, side); return key

    def pack(self, key):
        f, raw, pixel, side = self.jobs[key]
        kind = mimetypes.guess_type(f.name)[0] or "application/octet-stream"
        if f.suffix == ".m4a": kind = "audio/mp4"
        info = {}
        if kind.startswith("image/") and kind != "image/svg+xml" and Image:
            with Image.open(io.BytesIO(raw)) as im:
                moving = getattr(im, "n_frames", 1) > 1
                clear = im.mode in ("RGBA", "LA", "PA") and im.convert("RGBA").getchannel("A").getextrema()[0] < 250 or "transparency" in im.info
                w, h = im.size
                if pixel: form, opt = "WEBP", {"lossless": True}
                else: form, opt = FORMAT, {"quality": self.quality}
                limit = 10 ** 6 if pixel else max(side, 1)
                if h > w * 2.4: scale = min(1, limit / w, 12000 / h)  # a whole page from top to bottom: keep its width readable
                else: scale = min(1, limit / max(w, h))
                if not moving:
                    keep = self.cache / f"{key}-{form}-{limit}-{self.quality}"
                    if not keep.exists():
                        m = im.convert("RGBA" if clear else "RGB")
                        if scale < 1: m = m.resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.LANCZOS)
                        b = io.BytesIO(); m.save(b, form, **opt); t = keep.with_suffix(f".{os.getpid()}"); t.write_bytes(b.getvalue()); t.replace(keep)
                    small = keep.read_bytes()
                    if len(small) < len(raw) or scale < 1: raw, kind = small, "image/" + form.lower()
                info = {"w": round(w * scale), "h": round(h * scale), **({"clear": 1} if clear else {})}
        elif kind == "image/png": info = {"w": int.from_bytes(raw[16:20], "big"), "h": int.from_bytes(raw[20:24], "big")}
        self.info[key] = info
        self.out[key] = f"data:{kind};base64," + base64.b64encode(raw).decode()

    def run(self):
        with ThreadPoolExecutor(max(1, min(6, (os.cpu_count() or 2) - 1))) as p: list(p.map(self.pack, self.jobs))


# ---- reading and checking the content
def unknown(d, allowed, where):
    for k in d:
        if k not in allowed and not k.startswith("_"): errors.append(f'{where}: "{k}" is not a field of the format')


def one_pic(p, media, where, label="", side=0):
    if p is None: return {"label": label, "src": None}
    p = {"src": p} if isinstance(p, str) else dict(p)
    if "src" not in p: errors.append(f'{where}: a picture needs "src" (a path, or null when there is none)'); return None
    out = {"label": p.get("label", label), "src": media.add(p["src"], where, p.get("pixel", False), side) if p["src"] else None}
    if p.get("pixel"): out["pixel"] = 1
    if p.get("back"):
        if not re.fullmatch(r"#[0-9a-fA-F]{6}", p["back"]): errors.append(f'{where}: "back" is a color like #efe6d2')
        out["back"] = p["back"]
    return out


def read_item(i, s, media, seen):
    where = f'{s["name"]} / {i.get("id") or i.get("name") or "?"}'
    unknown(i, ITEM_KEYS, where)
    if not re.fullmatch(r"[A-Za-z0-9][\w.\-+~]*", str(i.get("id", ""))): errors.append(f'{where}: "id" is missing, or has characters other than letters, digits and . _ - + ~'); return None
    if i["id"] in seen: errors.append(f'{where}: the id {i["id"]} is used twice')
    seen.add(i["id"]); o = {k: v for k, v in i.items() if k not in ("md", "pics", "videos", "sounds", "options", "print") and not k.startswith("_") and v not in (None, [], "")}
    if s.get("cols"):
        if len(i.get("cells", [])) != len(s["cols"]): errors.append(f'{where}: {len(i.get("cells", []))} cells for {len(s["cols"])} columns')
        o.setdefault("name", str((i.get("cells") or ["?"])[0]))
    elif not i.get("name"): errors.append(f'{where}: "name" is missing')
    if i.get("md"): o["html"] = markdown(i["md"])
    if i.get("pics"):
        o["pics"] = [x for x in (one_pic(p, media, where, side=s.get("maxSide", 0)) for p in i["pics"]) if x]
        names = [p["label"] for p in o["pics"]]
        if len(names) > 1 and len(set(names)) < len(names): errors.append(f"{where}: give every picture its own label, so that a comment says which one it is about")
        if not any(p["src"] for p in o["pics"]): warnings.append(f"{where}: none of its pictures exists")
    for kind in ("videos", "sounds"):
        if i.get(kind): o[kind] = [{**({"src": v} if isinstance(v, str) else v), "src": media.add(v if isinstance(v, str) else v["src"], where)} for v in i[kind]]
    for c in i.get("colors", []):
        if not (isinstance(c, list) and len(c) == 2 and re.fullmatch(r"#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?", str(c[1]))): errors.append(f'{where}: "colors" is a list like [["Sea", "#2b7fa3"]], not {dump(c)}')
    if i.get("options"):
        o["options"] = {}
        for k, v in i["options"].items():
            v = {"text": v} if isinstance(v, str) else dict(v)
            if not re.fullmatch(r"[A-Z]", k): errors.append(f"{where}: name the options A, B, C, not {k}")
            o["options"][k] = {"text": v.get("text", ""), **({"pic": one_pic(v["pic"], media, where, k)} if v.get("pic") else {})}
        if len(o["options"]) < 2: errors.append(f"{where}: a question needs at least two options")
        if i.get("advice") and i["advice"] not in o["options"]: errors.append(f'{where}: the advice {i["advice"]} is not one of the options')
        if not i.get("advice"): warnings.append(f"{where}: no advice. Say which option you would take")
    for l in i.get("links", []):
        if not re.match(r"(https?://|\.{0,2}/|[\w-]+[./])", l.get("href", "")) or re.match(r"\s*(javascript|data):", l.get("href", ""), re.I): errors.append(f'{where}: the link {l.get("href")} is not a web address or a path')
    if i.get("kind") and i["kind"] not in ("start", "step", "choice", "end"): errors.append(f'{where}: kind is start, step, choice or end')
    o["print"] = sha(str(i["print"]) if "print" in i else dump({k: v for k, v in o.items() if k not in ("advice", "tag", "tags", "next", "auto", "from")}))
    if "print" in i: o["own"] = 1
    return o


def check_flows(parts):
    flows = [s for p in parts for s in p["sections"] if s.get("flow")]; ids = {i["id"]: i for s in flows for i in s["items"]}
    for s in flows:
        for i in s["items"]:
            i["next"] = [{"to": n} if isinstance(n, str) else n for n in i.get("next", [])]
            for n in i["next"]:
                where, label = f'{s["name"]} / {i["id"]}', n.get("label", "")
                if n.get("to") not in ids: errors.append(f'{where}: leads to {n.get("to")}, which is not a step of a flow')
                if len(label) > 28 or max(map(len, label.split() or [""])) > 14: warnings.append(f'{where}: the label "{label}" is too long for the map. Two lines of 14 characters fit')
            if not i["next"] and i.get("kind") != "end": warnings.append(f'{s["name"]} / {i["id"]}: a dead end. Nothing follows, and it is not marked as an end')
            if i.get("kind") == "choice" and len(i["next"]) < 2: warnings.append(f'{s["name"]} / {i["id"]}: a choice with fewer than two ways out')
    for s in flows:
        here = {i["id"] for i in s["items"]}; found = [i["id"] for i in s["items"] if i.get("kind") == "start"] or [s["items"][0]["id"]]
        found += [n["to"] for o in flows if o is not s for i in o["items"] for n in i["next"] if n.get("to") in here]
        for r in found: found += [n["to"] for n in ids[r]["next"] if n.get("to") in here and n["to"] not in found]
        for i in s["items"]:
            if i["id"] not in found: warnings.append(f'{s["name"]} / {i["id"]}: no way leads here')


def check_trees(parts):
    """Generations: "from" names the parents. A section with "layout": "tree" shows them side by side."""
    items = {i["id"]: i for p in parts for s in p["sections"] for i in s["items"]}; state = {}
    for i in items.values():
        i_from = i.get("from")
        if isinstance(i_from, str): i["from"] = [i_from]
        for f in i.get("from", []):
            if f not in items: errors.append(f'{i.get("name")}: comes from {f}, which is not on the page')
    def round_trip(k):  # without recursion, so that a long line of versions is no problem
        stack = [(k, iter(items[k].get("from", [])))]; state[k] = 1
        while stack:
            at, rest = stack[-1]; n = next(rest, None)
            if n is None: state[at] = 2; stack.pop()
            elif n not in items: continue
            elif state.get(n) == 1: errors.append(f"{items[n]['name']}: comes from itself, by way of {items[at]['name']}"); return
            elif n not in state: state[n] = 1; stack.append((n, iter(items[n].get("from", []))))
    for k in items:
        if k not in state: round_trip(k)
    for s in (s for p in parts for s in p["sections"]):
        if s.get("layout") not in (None, "grid", "tree"): errors.append(f'{s["name"]}: layout is grid or tree')
        if s.get("layout") != "tree":
            if s.get("trees") or s.get("gens"): errors.append(f'{s["name"]}: "trees" and "gens" need "layout": "tree"')
            continue
        s["trees"] = [{"of": t} if isinstance(t, str) else dict(t) for t in s.get("trees", [])]
        for t in s["trees"]:
            unknown(t, {"of", "note", "tags"}, f'{s["name"]}, tree {t.get("of")}')
            if t.get("of") not in items: errors.append(f'{s["name"]}: there is no {t.get("of")} to show a tree of')


def read(content, base, media):
    unknown(content, TOP_KEYS, "content"); parts, seen, names = [], set(), set()
    if not content.get("project"): errors.append('content: "project" is missing')
    for p in content.get("parts", []):
        unknown(p, PART_KEYS, f'part {p.get("id")}')
        for k in ("id", "name"):
            if not p.get(k): errors.append(f'a part has no "{k}"')
        if p.get("id") in names: errors.append(f'the part id {p["id"]} is used twice')
        names.add(p.get("id"))
        secs = p.get("sections") or [{"id": "all", "name": p.get("name", ""), **{k: p[k] for k in SECTION_KEYS - {"id", "name"} if k in p}}]; out = []
        for n, s in enumerate(secs):
            s = dict(s); s.setdefault("name", p.get("name", "")); s.setdefault("id", str(n + 1)); unknown(s, SECTION_KEYS, f'section {s["name"]}')
            items = list(s.get("items", []))
            if s.get("file"):
                f = base / s["file"]
                if f.is_file(): items += chapters(f'{p.get("id")}-{s["id"]}', f.read_text(encoding="utf-8"))
                else: errors.append(f'{s["name"]}: there is no file {s["file"]}')
            s["items"] = [x for x in (read_item(i, s, media, seen) for i in items) if x]
            if not s["items"] and not s.get("trees"): warnings.append(f'{p.get("name")} / {s["name"]}: empty, so it is left out'); continue
            if not s.get("flow") and any(i.get("next") for i in s["items"]): errors.append(f'{s["name"]}: "next" needs "flow": true on the section')
            out.append({k: v for k, v in s.items() if k not in ("file", "maxSide")})
        if out: parts.append({"id": p.get("id"), "name": p.get("name"), "say": p.get("say", ""), "group": p.get("group", "The project"), "sections": out})
    check_flows(parts); check_trees(parts); return parts


def ledger(path, parts, write):
    """A number such as D3 or N12 is never used twice: an old answer would point at the wrong thing."""
    old = json.loads(path.read_text(encoding="utf-8")) if path.is_file() else {}; now = dict(old)
    for i in (i for p in parts for s in p["sections"] for i in s["items"] if (i.get("options") or i.get("tick")) and re.fullmatch(r"[A-Z]{1,2}\d+", i["id"])):
        was = old.get(i["id"])
        if was and was != i["name"]: warnings.append(f'{i["id"]} was "{was}" and is now "{i["name"]}". If it is another thing, give it a new number')
        now[i["id"]] = i["name"]
    if write and now != old: path.write_text(json.dumps(now, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def newer(page, content, parts_in, media):
    """What was saved after the page was built. Screenshots are only as new as the day they were taken: this can't see that the product has changed."""
    base = content.parent; used = [content] + [j[0] for j in media.jobs.values()] + [base / s["file"] for p in parts_in for s in [p, *p.get("sections", [])] if s.get("file")] + list((base / "rounds").glob("*.json"))
    built = page.stat().st_mtime; return sorted({os.path.relpath(f, base) for f in used if f.is_file() and f.stat().st_mtime > built})


def look(theme, base):
    accent = theme.get("accent", "#3457d5")
    if not re.fullmatch(r"#[0-9a-fA-F]{6}", accent): errors.append("theme: accent is a color like #3457d5"); accent = "#3457d5"
    lin = lambda c: c / 12.92 if c <= .03928 else ((c + .055) / 1.055) ** 2.4
    r, g, b = (lin(int(accent[k:k + 2], 16) / 255) for k in (1, 3, 5)); light = .2126 * r + .7152 * g + .0722 * b
    face, fonts = "", theme.get("font") or []; fonts = [fonts] if isinstance(fonts, str) else fonts
    for n, name in enumerate(fonts):
        f = base / name
        if f.is_file(): face += "@font-face{font-family:Project%d;src:url(data:font/%s;base64,%s)}" % (n, f.suffix[1:], base64.b64encode(f.read_bytes()).decode())
        else: errors.append(f'theme: there is no font {name}')
    mode = {"light": "light", "dark": "dark"}.get(theme.get("mode"), "light dark")
    return {"%%FONT%%": face, "%%HEAD_FONT%%": "".join(f"Project{n}," for n in range(len(fonts))), "%%ACCENT%%": accent, "%%ON_ACCENT%%": "#111" if light > .179 else "#fff", "%%SCHEME%%": mode}


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("content", type=Path); a.add_argument("-o", "--out", type=Path); a.add_argument("--check", action="store_true"); a = a.parse_args()
    base = a.content.resolve().parent
    try: content = json.loads(a.content.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as e: sys.exit(f"{a.content}: {e}")
    media = Media(base, content.get("maxSide", 1600), content.get("quality", 60)); parts = read(content, base, media)
    css = look(content.get("theme", {}), base)
    if not parts: errors.append("there is nothing to show")
    ledger(base / "used-numbers.json", parts, write=not errors and not a.check)
    now = {} if errors else rounds.put_on_page(parts, media, base, warnings)
    for w in warnings: print("look at:", w)
    if errors: print("\n".join("WRONG: " + e for e in errors)); sys.exit(1)
    n = sum(len(s["items"]) for p in parts for s in p["sections"])
    if a.check:
        print(f"the content is right: {len(parts)} parts, {n} things"); page = a.out or base / "human-review.html"
        late = newer(page, a.content.resolve(), content["parts"], media) if page.is_file() else None
        print("no page yet" if late is None else "the page is as new as its content" if not late else f"the page is out of date. Newer than it: {', '.join(late[:5])}{f' and {len(late) - 5} more' if len(late) > 5 else ''}"); return
    media.run()
    for i in (i for p in parts for s in p["sections"] for i in s["items"]):
        for p in i.get("pics", []) + [o["pic"] for o in i.get("options", {}).values() if o.get("pic")]:
            if p["src"]: p.update({k: v for k, v in media.info[p["src"]].items()})
    order = list(dict.fromkeys(p["group"] for p in parts)); parts.sort(key=lambda p: order.index(p["group"]))
    title = content.get("title") or content["project"] + ": review"
    data = {"project": content["project"], "id": content.get("id") or re.sub(r"\W+", "-", content["project"].lower()).strip("-"), "title": title, "lang2": content.get("lang2", ""),
            "intro": content.get("intro") or "Comment on anything. All you touch lands in the text at the bottom: press Copy all, paste it into the chat, then press Clear.",
            "made": datetime.datetime.now().strftime("%d %B %Y, %H:%M").lstrip("0"), "parts": parts,
            "round": now["round"], "news": now["news"]}
    data["code"] = rounds.sha(dump([now["round"], now["marks"], parts]), 6)
    safe = lambda x: dump(x).replace("<", "\\u003c")
    style = (ASSETS / "page.css").read_text(encoding="utf-8")
    for k, v in css.items(): style = style.replace(k, v)
    fill = {"TITLE": html.escape(title), "CSS": style, "DATA": safe(data), "MEDIA": safe(media.out), "JS": (ASSETS / "page.js").read_text(encoding="utf-8")}
    page = re.sub(r"%%(TITLE|CSS|DATA|MEDIA|JS)%%", lambda m: fill[m[1]], (ASSETS / "page.html").read_text(encoding="utf-8")).replace('<html lang="en">', f'<html lang="{html.escape(content.get("lang", "en"), True)}">', 1)
    out = a.out or base / "human-review.html"; out.parent.mkdir(parents=True, exist_ok=True); out.write_text(page, encoding="utf-8"); size = out.stat().st_size / 1e6
    rounds.remember(base, data["code"], now["marks"])
    print(f"{out}\n{len(parts)} parts, {n} things, {len(media.out)} files inside, {size:.1f} MB")
    if now["news"]: print("round", str(now["round"]) + ":", now["news"])
    if not Image and media.out: print("look at: Pillow is not installed, so pictures went in at full size (python3 -m pip install pillow)")
    if size > 25: print("look at: over 25 MB is slow to send and to open on a phone. Lower maxSide or quality, or leave parts out")


if __name__ == "__main__": main()
