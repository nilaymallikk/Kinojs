import unittest
from planner import plan


def data(prompt="", seconds=13):
    return dict(mode="plan",style="Socrates",at=2,end=4,provider="Local",selected="clip1",prompt=prompt,media=[
        dict(kind="Image", name="Shot 12", id="a"),
        dict(kind="Image", name="Shot 2", id="b"),
        dict(kind="Audio", name="Music", id="m", length=90),
        dict(kind="Audio", name="Narration.wav", id="v", length=seconds),
    ])


class Planner(unittest.TestCase):
    def test_voice_boundaries(self):
        steps=plan(data())["edits"]
        self.assertEqual([s["media"] for s in steps],["v","b","a","b"])
        self.assertEqual([s["start"] for s in steps],[4,4,10,16])
        self.assertEqual(steps[-1]["length"],1)

    def test_ten_minutes(self):
        steps=plan(data(seconds=600))["edits"]
        self.assertEqual(len(steps),101)
        self.assertEqual(steps[-1]["start"]+steps[-1]["length"],604)

    def test_assisted_edit(self):
        self.assertEqual(plan(data("Zoom 8%"))["edits"][0]["value"],.08)
        self.assertEqual(plan(data("volume 25%"))["edits"][0]["value"],.25)

    def test_unicode(self):
        step=plan(data("Title: সক্রেটিস"))["edits"][0]
        self.assertEqual((step["start"],step["text"]),(2,"সক্রেটিস"))

    def test_no_accidental_assembly(self):
        with self.assertRaises(ValueError):
            plan(data("delete all"))

    def test_empty(self):
        d=data()
        d["media"]=[]
        with self.assertRaises(ValueError):
            plan(d)

    def test_short(self):
        d=data(seconds=8)
        d["style"]="Short"
        self.assertEqual([s["length"] for s in plan(d)["edits"]],[8,3,3,2])
