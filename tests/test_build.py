"""python3 -m unittest discover tests"""
import json, subprocess, sys, tempfile, unittest
from pathlib import Path
BUILD = Path(__file__).resolve().parent.parent / "skills/human-review-loop/scripts/build.py"
Q = {"id": "D1", "name": "Which one?", "options": {"A": "This", "B": "That"}, "advice": "A"}


class Build(unittest.TestCase):
    def setUp(self): self.t = tempfile.TemporaryDirectory(); self.d = Path(self.t.name)
    def tearDown(self): self.t.cleanup()

    def run_it(self, items, *args, part={}, **top):
        (self.d / "content.json").write_text(json.dumps({"project": "T", "parts": [{"id": "p", "name": "P", "items": items, **part}], **top}), encoding="utf-8")
        r = subprocess.run([sys.executable, str(BUILD), str(self.d / "content.json"), *args], capture_output=True, text=True)
        self.assertNotIn("Traceback", r.stderr); return r.returncode, r.stdout + r.stderr

    def wrong(self, words, items, **k):
        code, out = self.run_it(items, **k); self.assertEqual(code, 1, out); self.assertIn(words, out); self.assertFalse((self.d / "human-review.html").exists())

    def test_builds(self):
        code, out = self.run_it([Q]); self.assertEqual(code, 0, out); self.assertTrue((self.d / "human-review.html").exists())
    def test_check_writes_nothing(self):
        code, _ = self.run_it([Q], "--check"); self.assertEqual(code, 0); self.assertEqual([f.name for f in self.d.iterdir()], ["content.json"])
    def test_same_id_twice(self): self.wrong("used twice", [Q, Q])
    def test_missing_file(self): self.wrong("no file gone.png", [{"id": "a", "name": "A", "pics": ["gone.png"]}])
    def test_unknown_field(self): self.wrong('"optoins"', [{"id": "a", "name": "A", "optoins": {}}])
    def test_bad_advice(self): self.wrong("not one of the options", [{**Q, "advice": "C"}])
    def test_same_label_twice(self): self.wrong("own label", [{"id": "a", "name": "A", "pics": [None, None]}])
    def test_cells(self): self.wrong("1 cells for 2 columns", [{"id": "a", "cells": ["x"]}], part={"cols": ["A", "B"]})
    def test_script_link(self): self.wrong("not a web address", [{"id": "a", "name": "A", "links": [{"label": "x", "href": "javascript:alert(1)"}]}])
    def test_next_without_flow(self): self.wrong('needs "flow"', [{"id": "a", "name": "A", "next": ["a"]}])
    def test_flow_to_nowhere(self): self.wrong("not a step", [{"id": "a", "name": "A", "next": ["b"]}], part={"flow": True})

    def test_from_nowhere(self): self.wrong("not on the page", [{"id": "a", "name": "A", "from": ["b"]}])
    def test_from_itself(self): self.wrong("comes from itself", [{"id": "a", "name": "A", "from": ["b"]}, {"id": "b", "name": "B", "from": "a"}])
    def test_trees_without_layout(self): self.wrong('need "layout": "tree"', [{"id": "a", "name": "A"}], part={"trees": ["a"]})
    def test_tree_of_nothing(self): self.wrong("no b to show a tree of", [{"id": "a", "name": "A"}], part={"layout": "tree", "trees": ["b"]})
    def test_unknown_layout(self): self.wrong("layout is grid or tree", [{"id": "a", "name": "A"}], part={"layout": "trees"})

    def test_flow_advice(self):
        code, out = self.run_it([{"id": "a", "name": "A", "kind": "start", "next": ["b"]}, {"id": "b", "name": "B"}, {"id": "c", "name": "C", "kind": "end"}], part={"flow": True})
        self.assertEqual(code, 0, out); self.assertIn("b: a dead end", out); self.assertIn("c: no way leads here", out)

    def test_flow_to_another_section(self):
        two = {"sections": [{"id": "a", "name": "One", "flow": True, "items": [{"id": "a1", "name": "A", "next": [{"to": "b2", "label": "a label that is far too long"}]}]},
                                           {"id": "b", "name": "Two", "flow": True, "items": [{"id": "b1", "name": "B", "kind": "end"}, {"id": "b2", "name": "C", "kind": "end"}]}]}
        (self.d / "content.json").write_text(json.dumps({"project": "T", "parts": [{"id": "p", "name": "P", "sections": two["sections"]}]}), encoding="utf-8")
        r = subprocess.run([sys.executable, str(BUILD), str(self.d / "content.json")], capture_output=True, text=True); self.assertEqual(r.returncode, 0, r.stdout + r.stderr); self.assertNotIn("b2: no way", r.stdout + r.stderr)

    def test_question_number_used_again(self):
        self.run_it([Q]); code, out = self.run_it([{**Q, "name": "Something else?"}]); self.assertEqual(code, 0); self.assertIn("give it a new number", out)

    def test_content_cannot_break_out(self):
        code, _ = self.run_it([{"id": "a", "name": "</script><b>", "md": "<img src=x onerror=alert(1)> `a|b` %%JS%%"}]); page = (self.d / "human-review.html").read_text(encoding="utf-8")
        self.assertEqual(code, 0); self.assertEqual(page.count("</script>"), 3); self.assertNotIn("<img src=x", page); self.assertIn("%%JS%%", page)

    def test_document(self):
        (self.d / "a.md").write_text("# T\n\nHello\n\n## One\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n```\n## not a chapter\n```\n\n## Two\n\n- x\n  more\n- y\n", encoding="utf-8")
        code, out = self.run_it([], part={"file": "a.md"}); self.assertEqual(code, 0, out); self.assertIn("1 parts, 3 things", out)

    def test_changed_item_gets_a_new_print(self):
        def prints(i): self.run_it([i]); page = (self.d / "human-review.html").read_text(encoding="utf-8"); return page.split('"print":"')[1][:8]
        a = prints(Q); self.assertEqual(a, prints({**Q, "advice": "B"})); self.assertNotEqual(a, prints({**Q, "options": {"A": "This", "B": "Other"}}))


if __name__ == "__main__": unittest.main()
