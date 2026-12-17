"""Snapshot consistency checks, not epigraphic certification."""

from pathlib import Path
from html.parser import HTMLParser
import base64, csv, json, sys
from xml.etree import ElementTree
from collections import Counter

out = Path(sys.argv[1])


def records(name):
    with (out / name).open(newline="") as f:
        return list(csv.DictReader(f))


raster = records("raster.csv")
vector = records("vector.csv")
r4 = records("r4.csv")
assert len(r4) == 477 and len({x["scalar"] for x in r4}) == 477
assert len(raster) == 852 and len({x["file"] for x in raster}) == 851
assert len(vector) == 95
assert sum(x["status"] == "reading-only" for x in vector) == 31
assert len(set(x["scalars"] for x in raster if x["status"] == "single-cell")) == 39
assert {x["scalars"] for x in raster if x["status"] == "numeral"} == {
    f"U+{0x1D2E0 + n:X}" for n in range(20)
}
assert [x["scalars"] for x in raster if x["id"] == "Carter_T181"] == ["U+1553B U+1553C"]
assert [x["scalars"] for x in raster if x["id"] == "Carter_T145"] == ["U+1550E U+156D7"]
assert [x["scalars"] for x in raster if x["id"] == "Tokovinine_A_035"] == ["U+15501"]


class Check(HTMLParser):
    def __init__(self):
        super().__init__()
        self.kinds = Counter()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "article":
            self.kinds[a["data-kind"]] += 1
        if tag == "img" and "src" in a:
            kind, b = a["src"].split(",", 1)
            data = base64.b64decode(b, validate=True)
            if "svg" in kind:
                ElementTree.fromstring(data)
            else:
                assert data.startswith(b"\x89PNG")
            self.kinds["images"] += 1
        if tag == "a" and not a["href"].startswith("https://"):
            assert (out / a["href"]).exists()


parser = Check()
parser.feed((out / "review.html").read_text())
assert parser.kinds["pilot"] == 6 and parser.kinds["images"] > 200
pilot = json.loads((out / "pilot.json").read_text())["review_only"]
assert len(pilot) == 6 and all(
    not p["identity_approved"] and not p["rights_verified"] for p in pilot
)
print("PASS", parser.kinds)
