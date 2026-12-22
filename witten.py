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


def apply_font_license(path):
    """Only the Witten editions have this grant. Leave generic builds alone."""
    notice = (SPEC.parent / "OFL.txt").read_text(encoding="utf-8")
    (path.parent / "OFL.txt").write_text(notice, encoding="utf-8")
    with TTFont(path, recalcTimestamp=False) as font:
        names = font["name"]
        assert names.getDebugName(9) == "Tommy Witten"
        fields = {
            0: "Original glyph drawings © Tommy Witten. Font software © 2026 Steve McDonald.",
            3: names.getDebugName(6) + " 0.1",
            5: "Version 0.1",
            9: "Tommy Witten",
            10: "Original glyph drawings by Tommy Witten. Experimental R4 font.",
            13: notice,
            14: "https://openfontlicense.org/",
        }
        for key, value in fields.items():
            names.removeNames(nameID=key)
            names.setName(value, key, 3, 1, 0x409)
        font["head"].fontRevision = 0.1
        font["OS/2"].fsType = 0
        font.save(path)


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
    family = {"pilot": FAMILY, "r4": "Maya Witten R4", "study": "Maya Witten"}[edition]
    destination = family.replace(" ", "")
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
                fill_cell=not name.startswith("num"),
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
    apply_font_license(source)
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
                **({"compiler": "assembly"} if edition != "pilot" else {}),
                profile=spec["profile"],
                family=family,
                study=edition == "study",
                credit=credit,
                provenance=spec["scope"],
                signs=signs,
                drawings=drawings,
                ligatures={},
                insertions={},
            ),
            indent=2,
        )
    )
    target = output / (destination + ".ttf")
    compile_font(source, metadata, target)
    if edition == "study":
        # Keep the compiler's 600-unit grid and placement tables intact.
        # 588 units of ink / 850 em units closely matches Georgia's 1419/2048.
        with TTFont(target, recalcTimestamp=False) as study:
            study["head"].unitsPerEm = 850
            hhea, os2 = study["hhea"], study["OS/2"]
            hhea.ascent = os2.sTypoAscender = os2.usWinAscent = 725
            hhea.descent = os2.sTypoDescender = -125
            os2.usWinDescent = 125
            study.save(target)
    apply_font_license(target)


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
