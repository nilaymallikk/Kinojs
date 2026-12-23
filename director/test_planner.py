import json
import pathlib
import tempfile
import unittest

from planner import plan


def data(prompt="", seconds=13, mode="plan", project_dir=""):
    return dict(
        mode=mode,
        style="Socrates",
        at=2,
        end=4,
        provider="Local",
        selected="clip1",
        prompt=prompt,
        project_name="Trial of Socrates",
        project_dir=project_dir,
        media=[
            dict(kind="Image", name="Shot 12", id="a", path=""),
            dict(kind="Image", name="Shot 2", id="b", path=""),
            dict(kind="Audio", name="Music", id="m", length=90, path=""),
            dict(kind="Audio", name="Narration.wav", id="v", length=seconds, path=""),
        ],
        clips=[
            dict(
                id="c1", name="Athens.png", start=0, length=12, title="সক্রেটিসের বিচার"
            ),
            dict(
                id="c2", name="Agora.png", start=12, length=18, title="এথেন্সের অভিযোগ"
            ),
        ],
    )


class Planner(unittest.TestCase):
    def test_voice_boundaries(self):
        steps = plan(data())["edits"]
        self.assertEqual([s["media"] for s in steps], ["v", "b", "a", "b"])
        self.assertEqual([s["start"] for s in steps], [4, 4, 10, 16])
        self.assertEqual(steps[-1]["length"], 1)
        self.assertAlmostEqual(steps[1]["pan_x"], 0.025)
        self.assertAlmostEqual(steps[2]["pan_x"], -0.025)

    def test_ten_minutes(self):
        steps = plan(data(seconds=600))["edits"]
        self.assertEqual(len(steps), 101)
        self.assertEqual(steps[-1]["start"] + steps[-1]["length"], 604)

    def test_assisted_edit(self):
        self.assertEqual(plan(data("Zoom 8%"))["edits"][0]["value"], 0.08)
        self.assertEqual(plan(data("volume 25%"))["edits"][0]["value"], 0.25)

    def test_unicode(self):
        step = plan(data("Title: সক্রেটিস"))["edits"][0]
        self.assertEqual((step["start"], step["text"]), (2, "সক্রেটিস"))

    def test_no_accidental_assembly(self):
        with self.assertRaises(ValueError):
            plan(data("delete all"))

    def test_empty(self):
        d = data()
        d["media"] = []
        with self.assertRaises(ValueError):
            plan(d)

    def test_short(self):
        d = data(seconds=8)
        d["style"] = "Short"
        self.assertEqual([s["length"] for s in plan(d)["edits"]], [8, 3, 3, 2])

    def test_local_models(self):
        self.assertEqual(plan(data(mode="models"))["models"], ["built-in-planner"])

    def test_script_and_youtube_ready(self):
        with tempfile.TemporaryDirectory() as tmp:
            res = plan(data(prompt="Trial of Socrates", mode="script", project_dir=tmp))
            self.assertTrue(pathlib.Path(res["saved"]).is_file())
            self.assertIn("[NARRATION]", res["script"])

            yt = plan(data(mode="youtube", project_dir=tmp))
            md = pathlib.Path(yt["saved"])
            self.assertTrue(md.is_file())
            text = md.read_text(encoding="utf-8")
            self.assertIn("00:00 সক্রেটিসের বিচার", text)
            self.assertIn("00:12 এথেন্সের অভিযোগ", text)
            meta = json.loads(
                (md.parent / "youtube-ready.json").read_text(encoding="utf-8")
            )
            self.assertEqual(len(meta["titles"]), 3)
            self.assertEqual(len(meta["chapters"]), 2)
