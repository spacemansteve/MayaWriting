"""Offline study palette, scalar index and HarfBuzz specimens."""

import base64
import csv
import hashlib
import io
import json
import re
import sys
import unicodedata
from pathlib import Path

from fontTools.ttLib import TTFont
from mot import CP, PROFILE, variant
from mot.assembly import GUIDE, templates
from PIL import Image, ImageOps

from assembly.examples import examples as lab_examples
from witten import SPEC
from verify_syllabary import cases, catalog, render, root

examples = {
    "balama": "ba hj la vj ma",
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


def preview_font(font):
    # Only this embedded copy maps the temporary empty-cell character.
    with TTFont(font, recalcTimestamp=False) as tt:
        for table in tt["cmap"].tables:
            if table.isUnicode() and table.format in (4, 12):
                table.cmap[GUIDE] = "guide"
        stream = io.BytesIO()
        tt.save(stream)
    return base64.b64encode(stream.getvalue()).decode()


def source_files(data, patterns, items):
    # Precompute the compiler's exact variant selection. Quarter turns swap axes.
    sizes = {(w, h) for boxes in patterns.values() for x, y, w, h in boxes}
    sizes |= {(h, w) for w, h in sizes}
    files = {s["id"]: s["files"] for s in items}
    result = {}
    for sign in data["signs"]:
        key = sign["id"]
        if key.startswith("num"):
            n = int(key[3:])
            label = (
                str(n) + "_6x2.svg"
                if n <= 5
                else f"{n // 5} × 5_6x2.svg" + (f" + {n % 5}_6x2.svg" if n % 5 else "")
            )
            result[key] = {f"{w}x{h}": label for w, h in sizes}
        else:
            by_name = {value: files[key][k] for k, value in sign["variants"].items()}
            result[key] = {
                f"{w}x{h}": by_name[variant(sign, "", w, h)] for w, h in sizes
            }
    return result


def reviewed_numbers(review):
    """Validate the app snapshot against the pinned artwork before publishing IDs."""
    if review["version"] != 1 or review["profile"] != catalog["profile"]:
        raise ValueError("Incompatible Thompson review")
    signs = {s["id"]: s for s in catalog["signs"]}
    numbers = {}
    for key, row in review["decisions"].items():
        if row["status"] != "Confirmed":
            continue
        sign = signs[key]
        expected = {f: catalog["sha256"][f] for f in sign["files"].values()}
        number = row["thompson"]
        if (
            row["form"] != key
            or row["reading"] != sign["reading"]
            # The archived decisions predate the Thompson-based R4 matches.
            or (sign["status"] != "matched" and row["studyCode"] != f"U+{sign['cp']:04X}")
            or row["drawings"] != expected
            or row["exceptions"]
            or not re.fullmatch(r"T[1-9][0-9]*[a-z]*", number)
        ):
            raise ValueError(f"Invalid or stale Thompson decision for {key}")
        if "evidence" in sign:
            chart = re.sub("^T0*", "T", sign["evidence"]["thompson"])
            approval = sign.get("visualReview")
            if approval is not None:
                # A visual decision can select a different suffix or a compound row.
                # Require the precise approved pairing and code point in that case.
                scalar = f"U+{sign['cp']:04X}"
                if sign["evidence"]["scalar"] != scalar or approval != {
                    "confirmed": number, "chart": chart, "scalar": scalar
                }:
                    raise ValueError(f"Stale visual review for {key}")
            elif chart != number:
                raise ValueError(f"Review R4 conflict for {key}")
        numbers[key] = number
    for sign in signs.values():
        if sign["status"] == "matched" and sign["id"] not in numbers:
            raise ValueError(f"Missing confirmed match for {sign['id']}")
    return numbers


def generate(art, *, lab=False):
    folder = root.parent / "assembly" if lab else root
    font = folder / ("MayaWittenAssembly.ttf" if lab else "study/MayaWitten.ttf")
    data = json.loads((root / "study/witten.json").read_text())
    patterns = templates(data)
    controls = {"space": 32, **{k: v for k, v in CP.items() if k not in ("ij", "lj")}}
    items = [dict(s) for s in catalog["signs"]]
    numbers = reviewed_numbers(json.loads((SPEC / "witten_thompson.json").read_text()))
    for item in items:
        if item["id"] in numbers:
            item["reviewT"] = numbers[item["id"]]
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
    with (folder / "index.csv").open("w", newline="") as stream:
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
                    s.get("reviewT", ref.get("thompson", "")),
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
            im.crop((0, int(size * 0.10), im.width, int(size * 0.90))), 15, "white"
        )

    line(sample, 166).save(folder / "blocks.png")
    line(" space ".join(s["id"] for s in items if s["status"] == "reviewed"), 145).save(
        folder / "reviewed.png"
    )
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
    sheet.save(folder / "inventory.png")
    with TTFont(font) as tt:
        private = {
            cp for cp in tt.getBestCmap() if unicodedata.category(chr(cp)) == "Co"
        }
    if lab:
        private.remove(GUIDE)
    assert private == {s["cp"] for s in items if s["status"] == "private"}
    phrase = "sign in this font uses" if len(private) == 1 else "signs in this font use"
    page = Path("syllabary.html").read_text()
    if lab:
        page = page.replace(
            "Unicode Explorer", "Assembly lab"
        ).replace(
            '<select id="preset"', '<strong>Assembly lab</strong><select id="preset"'
        )
        line(
            " space ".join(list(lab_examples.values())[i] for i in (0, 1, 2, 4, 6)), 240
        ).save(folder / "examples.png")
    for k, v in dict(
        EDITOR=Path("assembly/editor.js").read_text(),
        PAGE="u" if lab else "a",
        GUIDE=str(GUIDE),
        PATTERNS=json.dumps(patterns),
        SOURCES=json.dumps(source_files(data, patterns, items)),
        PRIVATE=f"{len(private)} {phrase} the Unicode Private Use Area.",
        FONT=preview_font(font),
        SAMPLE=uri(folder / "blocks.png", "image/png"),
        ITEMS=json.dumps(items),
        EXAMPLES=json.dumps(lab_examples if lab else examples | lab_examples),
        CP=json.dumps(controls),
        CONTEXTS=json.dumps({k: v[0] for k, v in cases.items()}),
    ).items():
        page = page.replace("@@" + k + "@@", v)
    assert "@@" not in page
    (folder / ("Assembly.html" if lab else "UnicodeExplorer.html")).write_text(page)
    if not lab:
        # Keep existing bookmarks pointed at the single current copy.
        (folder / "Study.html").write_text(
            '<!doctype html><meta charset="utf-8"><title>Unicode Explorer</title>'
            '<meta http-equiv="refresh" content="0; url=UnicodeExplorer.html">'
            '<a href="UnicodeExplorer.html">Unicode Explorer</a>'
        )


if __name__ == "__main__":
    generate(Path(sys.argv[1]))
