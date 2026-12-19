"""Separate experimental build using the shared assembly backend."""

import json

from fontTools.ttLib import TTFont
from mot.assembly import compile_assembly
from mot.font import validate


def build(study, out):
    data = json.loads((study / "witten.json").read_text())
    data["family"] = "Maya Witten Assembly"
    with TTFont(study / "source.ttf") as src:
        validate(data, src)
        return compile_assembly(src, data, out, preview=True)
