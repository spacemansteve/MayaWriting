"""Build Witten editions using the sibling MayaOpenType library."""
import argparse
import hashlib
import json
from pathlib import Path

import pathops as sk
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont
from mot import PROFILE, variant
from mot.outlines import painted_path, glyph
from mot.font import compile_font, polygon, save

SPEC = Path(__file__).resolve().parent / "spec"
FAMILY = "Maya Witten Pilot"


def number(art, value):
    if value <= 5:
        return art[f"{value}_6x2.svg"]
    bars, dots = divmod(value, 5)
    result = sk.Path()
    # SVG y points down. The lowest bar sits at zero.
    for row, n in enumerate([5] * bars + ([dots] if dots else [])):
        shape = art[f"{n}_6x2.svg"]
        x, y, r, b = shape.bounds
        result.addPath(
            shape.transform(1, 0, 0, 1, -(x + r) / 2, -row * 18 - (y + b) / 2)
        )
    return result


def build(art_dir, output, edition="pilot"):
    if edition not in ("pilot", "r4", "study"):
        raise ValueError("Unknown edition")
    spec = json.loads(
        (SPEC / ("witten.json" if edition == "pilot" else "syllabary.json")).read_text()
    )
    family = {"pilot": FAMILY, "r4": "Maya Witten R4", "study": "Maya Witten Study"}[
        edition
    ]
    destination = {
        "pilot": "MayaWitten",
        "r4": "MayaWittenR4",
        "study": "MayaWittenStudy",
    }[edition]
    if spec["profile"] != PROFILE["revision"]:
        raise ValueError("Recheck sign decisions for this revision")
    art_dir = Path(art_dir).resolve()
    output = Path(output).resolve()
    if output.is_relative_to(art_dir):
        raise ValueError("Use a separate output directory")
    art = {}
    for filename, digest in spec["sha256"].items():
        raw = (art_dir / filename).read_bytes()
        if hashlib.sha256(raw).hexdigest() != digest:
            raise ValueError(
                f"{filename}: artwork changed, review the new drawing first"
            )
        art[filename] = painted_path(raw)
    output.mkdir(parents=True, exist_ok=True)
    glyphs = {".notdef": polygon([[(0, 0), (0, 1), (1, 1), (1, 0)]], 400, 600)}
    signs = []

    def add(name, cp, drawings):
        variants = {}
        for size, path in drawings.items():
            source_name = name + "_" + size.replace(".", "p")
            glyphs[source_name] = glyph(path, 90 if name.startswith("num") else 0)
            variants[size] = source_name
        default = variant({"variants": variants}, "", 600, 600)
        signs.append(
            dict(
                cp=cp,
                id=name,
                glyph=default,
                variants=variants,
                frame=[50, 50, 950, 950] if name.startswith("num") else None,
                weights=[3, 3],
                size=list(
                    map(
                        int,
                        next(k for k, v in variants.items() if v == default).split("x"),
                    )
                ),
                anchor=[0.5, 0.5],
                join_variants=True,
            )
        )

    for record in spec["signs"]:
        if edition == "r4" and record["status"] == "private":
            continue
        name = record.get("id", record["reading"])
        files = record.get("files")
        if files is None:
            files = {
                k.rsplit("_", 1)[1][:-4]: k for k in art if k.startswith(name + "_")
            }
        add(name, record["cp"], {size: art[k] for size, k in files.items()})
        if edition == "study" and name in ("ba", "la"):
            signs[-1]["fill_boxes"] = [[171, 600]] if name == "ba" else [[429, 200]]
    for n in range(20):
        add("num" + str(n), PROFILE["ranges"][2][0] + n, {"6x6": number(art, n)})
    source = output / "source.ttf"
    credit = spec["credit"]
    save(
        source,
        glyphs,
        dict.fromkeys(glyphs, 1000),
        {s["cp"]: s["glyph"] for s in signs},
        family + " Source",
        credit=credit,
    )
    # Reuse quantized quadratic source geometry in reference diagrams.
    font = TTFont(source)
    gs = font.getGlyphSet()
    drawings = {}
    for name in glyphs:
        if name != ".notdef":
            pen = SVGPathPen(gs)
            gs[name].draw(pen)
            g = font["glyf"][name]
            drawings[name] = dict(
                path=pen.getCommands(), bounds=[g.xMin, g.yMin, g.xMax, g.yMax]
            )
    metadata = output / "witten.json"
    metadata.write_text(
        json.dumps(
            dict(
                version=2,
                profile=spec["profile"],
                family=family,
                study=edition == "study",
                credit=credit,
                provenance=spec["scope"],
                signs=signs,
                drawings=drawings,
                ligatures={},
                insertions={},
                # Ancient Maya App quadrat 301, in bottom-left font coordinates.
                quadrats={"ba/la/ma": [[0, 0, 171, 600], [171, 400, 429, 200],
                                       [171, 0, 429, 400]]} if edition == "study" else {},
            ),
            indent=2,
        )
    )
    compile_font(source, metadata, output / (destination + ".ttf"))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("edition", choices=["witten", "syllabary"])
    parser.add_argument("art", type=Path, nargs="?", default=SPEC.parent / "artwork/witten")
    parser.add_argument("folder", type=Path, nargs="?")
    args = parser.parse_args()
    folder = args.folder or Path("build") / args.edition
    if args.edition == "witten":
        build(args.art, folder)
    else:
        for edition in ("r4", "study"):
            build(args.art, folder / edition, edition)
