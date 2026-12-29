"""What was approved, and what was asked for, over several rounds. python3 -m unittest discover tests"""
import json, re, struct, subprocess, sys, tempfile, unittest, zlib
from pathlib import Path
S = Path(__file__).resolve().parent.parent / "skills/human-review-loop/scripts"
try:
    import PIL
except ImportError: PIL = None


def png(color, dots=0, note=b""):
    """A picture of 40 by 40 in one color, with some dots of another one, and a note that nobody sees."""
    rows = [[color] * 40 for _ in range(40)]
    for n in range(dots): rows[n // 40][n % 40] = (255, 255, 255)
    part = lambda k, d: struct.pack(">I", len(d)) + k + d + struct.pack(">I", zlib.crc32(k + d))
    return b"\x89PNG\r\n\x1a\n" + part(b"IHDR", struct.pack(">IIBBBBB", 40, 40, 8, 2, 0, 0, 0)) + (part(b"tEXt", b"note\0" + note) if note else b"") + part(b"IDAT", zlib.compress(b"".join(b"\0" + bytes(c for p in r for c in p) for r in rows))) + part(b"IEND", b"")


RED, BLUE, GREEN = (200, 30, 30), (30, 30, 200), (30, 160, 30)


class Rounds(unittest.TestCase):
    def setUp(self):
        self.t = tempfile.TemporaryDirectory(); self.d = Path(self.t.name); (self.d / "old.png").write_bytes(png(RED)); (self.d / "a.png").write_bytes(png(BLUE)); (self.d / "b.png").write_bytes(png(BLUE))
        self.items = [{"id": "D1", "name": "Which (one)?", "options": {"A": "This", "B": "That"}, "advice": "A"},
                      {"id": "frog", "name": "Frog", "text": "Hops.", "tick": True, "facts": [["Cost", 1]], "pics": [{"label": "Before", "src": "old.png"}, {"label": "After", "src": "a.png"}]},
                      {"id": "newt", "name": "Newt", "tick": True, "pics": ["b.png"]}]
    def tearDown(self): self.t.cleanup()

    def run_it(self, name, *args, text=None):
        r = subprocess.run([sys.executable, str(S / name), str(self.d / "content.json"), *args], capture_output=True, text=True, input=text, encoding="utf-8")
        self.assertNotIn("Traceback", r.stderr); return r.returncode, r.stdout + r.stderr

    def build(self):
        (self.d / "content.json").write_text(json.dumps({"project": "T", "parts": [{"id": "p", "name": "P", "items": self.items}]}), encoding="utf-8")
        code, self.out = self.run_it("build.py"); self.assertEqual(code, 0, self.out)
        page = (self.d / "human-review.html").read_text(encoding="utf-8"); self.data = json.loads(re.search(r'id="data">(.*?)</script>', page, re.S)[1])
        self.on = {i["id"]: i for p in self.data["parts"] for s in p["sections"] for i in s["items"]}
        first = self.data["parts"][0]; self.first = first["sections"][0]["refs"] if first["id"] == "this-round" else []; return self.data

    def say(self, body, code=None, **k):
        head = f"T: my review\n(round 1, page {code or self.data['code']} of 1 May 2026, 10:00)\n\n"
        c, out = self.run_it("answer.py", "-", text=head + body); self.assertEqual(c, 0, out); return out
    def do(self, *a): c, out = self.run_it("answer.py", *a); self.assertEqual(c, 0, out); return out
    def file(self, name): return json.loads((self.d / name).read_text(encoding="utf-8"))

    def approve(self): self.build(); self.say("Looks good, P (1 of 2): frog\n"); self.build()

    # ---- what was approved is protected
    def test_nothing_new_without_an_answer(self):
        self.build(); self.assertEqual(self.first, []); self.assertEqual(self.data["news"], ""); self.assertEqual(self.data["round"], 1); self.assertFalse((self.d / "approved.json").exists())

    def test_approved_and_unchanged_is_not_asked_again(self):
        self.approve(); self.assertNotIn("tick", self.on["frog"]); self.assertEqual(self.on["frog"]["yes"], 1); self.assertEqual(self.first, []); self.assertIn("1 thing you approved is unchanged", self.data["news"]); self.assertIn("tick", self.on["newt"])

    def test_changed_picture_is_reopened_even_without_its_tick(self):
        self.approve(); (self.d / "a.png").write_bytes(png(GREEN)); del self.items[1]["tick"]; self.build()
        self.assertEqual(self.first, ["frog"]); self.assertEqual(self.on["frog"]["lost"]["what"], ["picture"]); self.assertTrue(self.on["frog"]["tick"]); self.assertEqual([p["label"] for p in self.on["frog"]["pics"][:2]], ["You approved this", "Now"]); self.assertIn("frog: the person approved this in round 1, and it has changed", self.out)

    def test_going_back_to_the_old_picture_is_a_change(self):
        self.approve(); self.items[1]["pics"][1]["src"] = "old.png"; self.build(); self.assertEqual(self.first, ["frog"])
        self.items[1]["pics"] = ["old.png"]; self.build(); self.assertEqual(self.first, ["frog"])

    def test_leaving_out_the_picture_of_before_is_no_change(self):
        self.approve()
        for pics in (["a.png"], [{"label": "After", "src": "a.png"}], [{"label": "Was", "src": "old.png"}, {"label": "Is", "src": "a.png"}]): self.items[1]["pics"] = pics; self.build(); self.assertEqual(self.first, [], pics)

    def test_words_and_numbers(self):
        self.approve(); self.items[1].update(name="Toad", facts=[["Cost", 2]]); self.build(); self.assertEqual(self.on["frog"]["lost"]["what"], ["name", "numbers"]); self.assertEqual(self.on["frog"]["lost"]["was"], ["Frog", "Cost: 1"])

    def test_advice_and_tag_are_no_change(self): self.approve(); self.items[1].update(tag="New", tags=["x"]); self.build(); self.assertEqual(self.first, [])

    def test_gone(self):
        self.approve(); frog = self.items.pop(1); self.build(); self.assertEqual(self.first, ["frog"]); self.assertEqual(self.on["frog"]["lost"]["gone"], 1); self.assertEqual(len(self.on["frog"]["pics"]), 1); self.assertIn("not on the page any more", self.out)
        self.say("Looks good, Look here first (1 of 1): frog\n"); self.build(); self.assertEqual(self.first, []); self.assertEqual(self.file("approved.json"), {})

    def test_why(self):
        self.approve(); self.items[1]["text"] = "Jumps."; self.do("--also", "frog", "Asked for with D1"); self.build(); self.assertEqual(self.on["frog"]["lost"]["why"], "Asked for with D1"); self.assertNotIn("has changed since (", self.out)
        self.say("Looks good, P (1 of 2): frog\n"); self.items[1]["text"] = "Flies."; self.build(); self.assertEqual(self.on["frog"]["lost"]["why"], ""); self.assertIn("has changed since (text)", self.out)

    def test_a_yes_to_the_change_counts(self):
        self.approve(); (self.d / "a.png").write_bytes(png(GREEN)); self.build(); self.say("Looks good, P (1 of 2): frog\n"); self.build(); self.assertEqual(self.first, []); self.assertEqual(self.on["frog"]["yes"], 2)

    def test_a_yes_to_an_older_page_does_not_count(self):
        self.build(); (self.d / "a.png").write_bytes(png(GREEN)); out = self.say("Looks good, P (1 of 2): frog newt\n"); self.assertIn("frog is not as it was", out); self.assertEqual(list(self.file("approved.json")), ["newt"])
        self.build(); self.assertIn("tick", self.on["frog"])

    def test_a_page_nobody_knows(self): self.build(); out = self.say("Looks good, P (1 of 2): frog\n", code="abcdef"); self.assertIn("not remembered", out); self.assertEqual(self.file("approved.json"), {})

    def test_text_of_an_older_version_of_the_page(self):
        self.build(); c, out = self.run_it("answer.py", "-", text="T: my review\n(page of 1 May 2026, 10:00)\n\nLooks good, P (1 of 2): frog\n"); self.assertEqual(c, 0); self.assertIn("does not name its page", out); self.assertIn("frog", self.file("approved.json"))

    def test_a_sound_made_again_is_the_same_sound(self):
        box = lambda k, b: struct.pack(">I", len(b) + 8) + k + b; sound = lambda time, what: box(b"ftyp", b"M4A ") + box(b"moov", time) + box(b"mdat", what)
        self.items[1]["sounds"] = [{"label": "Play", "src": "s.m4a"}]; f = self.d / "s.m4a"; f.write_bytes(sound(b"monday", b"croak")); self.approve()
        f.write_bytes(sound(b"friday", b"croak")); self.build(); self.assertEqual(self.first, []); f.write_bytes(sound(b"friday", b"moo")); self.build(); self.assertEqual(self.on["frog"]["lost"]["what"], ["sound"])

    def test_the_picture_of_now_is_marked(self):
        self.items[1]["pics"] = [{"label": "Sketch", "src": "s.svg"}, {"label": "After", "src": "f.svg"}]; (self.d / "s.svg").write_text("<svg/>"); (self.d / "f.svg").write_text("<svg>1</svg>"); self.approve()
        (self.d / "f.svg").write_text("<svg>2</svg>"); self.build(); self.assertEqual([p["label"] for p in self.on["frog"]["pics"] if p.get("now")], ["Now"])

    @unittest.skipUnless(PIL, "needs Pillow")
    def test_edges_that_are_drawn_a_little_differently(self):
        from PIL import Image
        def big(name, dots, by):
            im = Image.new("RGB", (800, 1000), (100, 100, 100)); [im.putpixel((9 * n, n), (100 + by,) * 3) for n in range(dots)]; im.save(self.d / name)
        self.items[1]["pics"] = ["edge.png"]; big("edge.png", 0, 0); self.approve()
        big("edge.png", 60, 55); self.build(); self.assertEqual(self.first, [])
        big("edge.png", 60, 120); self.build(); self.assertEqual(self.first, ["frog"]); big("edge.png", 85, 55); self.build(); self.assertEqual(self.first, ["frog"])
    @unittest.skipUnless(PIL, "needs Pillow")
    def test_a_difference_nobody_sees(self):
        self.approve(); (self.d / "a.png").write_bytes(png(BLUE, note=b"another day")); self.build(); self.assertEqual(self.first, [])
        (self.d / "a.png").write_bytes(png((33, 33, 203))); self.build(); self.assertEqual(self.first, []); (self.d / "a.png").write_bytes(png(BLUE, dots=60)); self.build(); self.assertEqual(self.first, ["frog"])

    # ---- what was asked for stays open until the person closes it
    ASK = "Please change:\n1. [newt] P: Newt\n   About: Picture\n   → too sad\n     \n     and too small\n   → At 25% from the left, 40% from the top: eyes\n"

    def test_whole_loop(self):
        self.build(); self.say("Decided:\n- D1 → B: That (Which (one)?)\n   My comment: only at night\n\n" + self.ASK + "\nAnything else:\n   More music\n   Please change:\n\nNot answered yet, so not a yes: frog\n")
        asks = {a["id"]: a for a in self.file("rounds/1.json")["asks"]}; self.assertEqual(asks["D1"]["said"], ["B: That", "only at night"]); self.assertEqual(asks["D1"]["name"], "Which (one)?"); self.assertEqual(asks["newt"]["said"], ["About: Picture", "too sad\n\nand too small", "At 25% from the left, 40% from the top: eyes"]); self.assertEqual(asks["any-1"]["said"], ["More music\nPlease change:"])
        self.build(); self.assertIn("newt: asked in round 1, and nothing says what was done", self.out); self.assertIn("D1: answered in round 1, and still a question", self.out)
        self.items.pop(0); (self.d / "b.png").write_bytes(png(GREEN)); self.do("--did", "newt", "Happier", "--did", "D1", "Only at night", "--see", "D1", "frog", "--not-done", "any-1", "No money", "--unchecked", "sound"); self.build()
        self.assertEqual(self.first, ["any-1", "D1", "newt"]); self.assertEqual(self.data["news"], "You asked for 3 things: 2 done, 1 not done. Not checked: sound."); self.assertEqual([p["label"] for p in self.on["newt"]["pics"]], ["When you wrote this", "Now"]); self.assertEqual(self.on["D1"]["pics"][0]["label"], "Frog"); self.assertNotIn("nothing says", self.out)
        # the person closes two and sends one back
        self.say("Please change:\n1. [newt] P: Newt (still not right, asked in round 1)\n   → still sad\n\nLooks good, Look here first (2 of 2): any-1 D1\n"); self.do("--did", "newt", "Smiles"); self.build()
        self.assertEqual(self.first, ["newt"]); self.assertEqual([x["words"][-1] for x in self.on["newt"]["said"]], ["At 25% from the left, 40% from the top: eyes", "still sad"]); self.assertIn("asked for 2 times", self.out); self.assertEqual(self.file("rounds/1.json")["asks"][0]["closed"]["how"], "accepted")
        self.say("Looks good, P (1 of 2): newt\n"); self.build(); self.assertEqual(self.first, []); self.assertEqual(self.on["newt"]["yes"], 3)

    def test_done_but_nothing_changed(self): self.build(); self.say(self.ASK); self.do("--did", "newt", "Happier"); self.build(); self.assertIn("still looks exactly as it did", self.out)
    def test_the_same_text_twice(self): self.build(); self.say(self.ASK); self.assertIn("already saved as round 1", self.say(self.ASK)); self.assertFalse((self.d / "rounds/2.json").exists())
    def test_an_old_comment_that_was_not_cleared(self): self.build(); self.say(self.ASK); self.say(self.ASK.replace("Please change:\n1.", "Written before the last change, so maybe done already:\n-") + "\nLooks good, P (1 of 2): frog\n"); self.assertEqual(self.file("rounds/2.json")["asks"], [])
    def test_decisions_stay_on_a_list(self):
        self.build(); self.assertNotIn("decided-D1", self.on); self.say("Decided:\n- D1 → B: That (Which (one)?)\n   My comment: soon\n"); self.items.pop(0); self.build()
        self.assertEqual(self.on["decided-D1"]["cells"][:3], ["Which (one)?", "That; soon", "Nothing yet"]); p = self.data["parts"][-1]; self.assertEqual((p["name"], p["group"]), ("Decisions", "Behind it"))
        self.do("--did", "D1", "It is that now"); self.build(); self.say("Looks good, Look here first (1 of 1): D1\n"); self.build(); self.assertEqual(self.first, []); self.assertEqual(self.on["decided-D1"]["cells"][2], "It is that now")
        self.say("Please change:\n1. [decided-D1] Decisions: Which (one)?\n   → I want this after all\n"); self.do("--did", "decided-D1", "Back to this"); self.build(); self.assertEqual(self.first, ["decided-D1"])
        self.say("Looks good, Decisions (1 of 1): decided-D1\n"); self.build(); self.assertEqual(self.first, [])
    def test_colors_are_compared(self):
        self.items[1]["colors"] = [["Skin", "#336699"]]; self.approve(); self.items[1]["colors"] = [["Skin", "#336698"]]; self.build(); self.assertEqual(self.on["frog"]["lost"]["what"], ["colors"])
        self.items[1]["colors"] = [["Skin", "blue"]]; (self.d / "content.json").write_text(json.dumps({"project": "T", "parts": [{"id": "p", "name": "P", "items": self.items}]}), encoding="utf-8"); c, out = self.run_it("build.py"); self.assertEqual(c, 1); self.assertIn('"colors" is a list', out)
    def test_a_comment_ends_an_approval(self): self.approve(); self.say("Please change:\n1. [frog] P: Frog\n   → bigger\n"); self.assertEqual(self.file("approved.json"), {}); a = self.file("rounds/2.json")["asks"][0]; self.assertTrue((self.d / a["approved"]["pics"][1]["file"]).is_file())
    def test_about_something_gone(self): self.build(); self.say("About things that are no longer on the page:\n- [x] → bring it back\n"); self.build(); self.assertEqual(self.first, ["x"]); self.assertEqual(self.on["x"]["said"][0]["words"], ["bring it back"])
    def test_nobody_but_the_person_closes(self): self.build(); self.say(self.ASK); c, out = self.run_it("answer.py", "--did", "frog", "x"); self.assertEqual(c, 1); self.assertIn("frog is not open", out); self.assertNotIn("closed", self.file("rounds/1.json")["asks"][0])
    def test_lines_that_fit_nowhere_are_named(self): self.build(); self.assertIn('read it yourself: "hello there"', self.say("hello there\n\nLooks good, P (1 of 2): frog\n"))
    def test_not_an_answer(self): self.build(); c, out = self.run_it("answer.py", "-", text="hello"); self.assertEqual(c, 1); self.assertFalse((self.d / "rounds").exists())
    def test_broken_round_is_not_thrown_away(self): self.build(); (self.d / "rounds").mkdir(); (self.d / "rounds/1.json").write_text("{"); c, out = self.run_it("build.py"); self.assertEqual(c, 1); self.assertIn("repair it", out)
    def test_check_says_when_the_page_is_old(self):
        import os; self.build(); self.assertIn("as new as its content", self.run_it("build.py", "--check")[1]); t = (self.d / "human-review.html").stat().st_mtime + 5; (self.d / "a.png").write_bytes(png(GREEN)); os.utime(self.d / "a.png", (t, t))
        self.assertIn("out of date. Newer than it: a.png", self.run_it("build.py", "--check")[1]); (self.d / "human-review.html").unlink(); self.assertIn("no page yet", self.run_it("build.py", "--check")[1])
    def test_check_writes_nothing(self): self.build(); (self.d / "shown.json").unlink(); self.run_it("build.py", "--check"); self.assertFalse((self.d / "shown.json").exists())


if __name__ == "__main__": unittest.main()
