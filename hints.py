"""Reproject app raster hints for inspection only. Never infer an IJ recipe."""

import csv
import json
import sys
from pathlib import Path

from witten import SPEC
from proof_witten import out, render, scalars


def report(snapshot, app):
    with snapshot.open(newline="") as stream:
        rows = list(csv.DictReader(stream))
    regions = json.loads((app / "infix_regions.json").read_text())["glyphs"]
    audit = []
    for sign in json.loads((SPEC / "witten.json").read_text())["signs"]:
        for identifier in sign["raster"]:
            (row,) = [x for x in rows if x["id"] == identifier]
            assert row["scalars"] == f"U+{sign['cp']:X}"
            info = dict(
                id=identifier,
                reading=sign["reading"],
                cp=sign["cp"],
                orientation=row["orientation"],
                rotatable=row["rotatable"] == "True",
                affix=row["affix"] == "True",
            )
            audit.append(info)
            matches = [
                x for x in regions if x["glyph_id"] == identifier and x["infix_region"]
            ]
            if not matches:
                continue
            (hint,) = matches
            r = hint["infix_region"]
            x, y, w, h = (r[k] for k in ("x", "y", "width", "height"))
            # Compare the unchanged normalized rectangle with the square
            # Witten block. This deliberately does not invent a registration.
            image = render(scalars(sign["reading"]), 1000).convert("L")
            crop = image.crop(
                (
                    round(600 * x),
                    200 + round(600 * y),
                    round(600 * (x + w)),
                    200 + round(600 * (y + h)),
                )
            )
            info.update(
                source_hint=hint,
                unregistered_y_up=[x, round(1 - y - h, 6), w, h],
                ink_fraction=round(
                    sum(crop.histogram()[:128]) / (crop.width * crop.height), 4
                ),
            )
    (out / "composition-review.json").write_text(json.dumps(audit, indent=2))
    print([(i["reading"], i["ink_fraction"]) for i in audit if "ink_fraction" in i])


if __name__ == "__main__":
    report(Path(sys.argv[1]), Path(sys.argv[2]))
