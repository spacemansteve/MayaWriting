"""Offline study palette, scalar index and HarfBuzz specimens."""

import base64
import csv
import hashlib
import json
import sys
import unicodedata
from fontTools.ttLib import TTFont
from pathlib import Path

from PIL import Image, ImageOps

from mot import CP, PROFILE
from verify_syllabary import cases, catalog, render, root

examples = {
    "balama · 301": "ba hj la vj ma",
    "Two pairs": "bu hj pu space xo vj lo",
    "Square and comb": "ka_square space ka hj ku",
    "Four signs": "ki vj xo hj bu vj pu",
    "Private pair": "ba hj cha",
    "Mixed block": "tzi vj na hj ko",
    "Small forms": "BS ko hj ku hj chi hj pu ES vj na",
    "Alternates": "je_square space je vj chi space ji_square space ji vj i",
    "Table 20 · first column": "mu vj mu vj ku",
    "Numeral": "num19 vj xo",
    "Color and damage": "xo mr90 cm space bu d4",
}


def uri(path, mime):
    return "data:" + mime + ";base64," + base64.b64encode(path.read_bytes()).decode()


def generate(art):
    font = root / "study/MayaWittenStudy.ttf"
    controls = {"space": 32, **{k: v for k, v in CP.items() if k not in ("ij", "lj")}}
    items = [dict(s) for s in catalog["signs"]]
    for n in range(20):
        items.append(
            dict(
                id="num" + str(n),
                reading=str(n),
                status="number",
                cp=PROFILE["ranges"][2][0] + n,
                files={"6x2": str(n) + "_6x2.svg"} if n <= 5 else {},
                note="Witten numeral"
                if n <= 5
                else "Composed from Witten dots and bars.",
            )
        )
    codes = controls.copy()
    with (root / "index.csv").open("w", newline="") as stream:
        writer = csv.writer(stream)
        writer.writerow(
            [
                "reading",
                "form",
                "scalar",
                "status",
                "R4 page",
                "Thompson",
                "artwork",
                "notes",
            ]
        )
        for s in items:
            codes[s["id"]] = s["cp"]
            suffix = " · square" if s["id"].endswith("_square") else ""
            s["label"] = s["reading"] + suffix
            s["images"] = {}
            for size, file in s["files"].items():
                assert (
                    hashlib.sha256((art / file).read_bytes()).hexdigest()
                    == catalog["sha256"][file]
                )
                s["images"][size] = uri(art / file, "image/svg+xml")
            ref = s.get("evidence", {})
            writer.writerow(
                [
                    s["reading"],
                    s["id"],
                    f"U+{s['cp']:04X}",
                    s["status"],
                    ref.get("page", ""),
                    ref.get("thompson", ""),
                    " | ".join(s["files"].values()),
                    s["note"],
                ]
            )

    def text(seq):
        return "".join(chr(codes[k]) for k in seq.split())

    sample = " space ".join(
        [
            "bu hj pu",
            "xo vj lo",
            "ba hj cha",
            "tzi vj na hj ko",
            "ka_square",
            "ka hj ku",
            "num19 vj xo",
            "xo mr90 cm",
        ]
    )

    def line(seq, size):
        im = render(font, text(seq), size)
        return ImageOps.expand(
            im.crop((0, int(size * 0.14), im.width, int(size * 0.86))), 15, "white"
        )

    line(sample, 166).save(root / "blocks.png")
    line(
        " space ".join(s["id"] for s in items if s["status"] == "reviewed"), 145
    ).save(root / "reviewed.png")
    rows = []
    for i in range(0, 92, 10):
        rows.append(
            line(" space ".join(s["id"] for s in items[i : min(i + 10, 92)]), 110)
        )
    sheet = Image.new(
        "RGB", (max(im.width for im in rows), sum(im.height for im in rows)), "white"
    )
    for i, im in enumerate(rows):
        sheet.paste(im, (0, i * im.height))
    sheet.save(root / "inventory.png")
    with TTFont(font) as tt:
        private = {cp for cp in tt.getBestCmap() if unicodedata.category(chr(cp)) == "Co"}
    assert private == {s["cp"] for s in items if s["status"] == "private"}
    phrase = "sign in this font uses" if len(private) == 1 else "signs in this font use"
    page = Path("syllabary.html").read_text()
    for k, v in dict(
        PRIVATE=f"{len(private)} {phrase} the Unicode Private Use Area.",
        FONT=uri(font, "font/ttf").split(",", 1)[1],
        SAMPLE=uri(root / "blocks.png", "image/png"),
        ITEMS=json.dumps(items),
        EXAMPLES=json.dumps(examples),
        CP=json.dumps(controls),
        CONTEXTS=json.dumps({k: v[0] for k, v in cases.items()}),
    ).items():
        page = page.replace("@@" + k + "@@", v)
    (root / "Study.html").write_text(page)


if __name__ == "__main__":
    generate(Path(sys.argv[1]))
