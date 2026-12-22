"""Compare every source with the real contextual output in both editions."""

import io
import json
import statistics
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

import ots
import resvg_py
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from PIL import Image, ImageChops, ImageOps

from witten import SPEC
from mot import CP, TRANS, layout

root = Path("build/syllabary")
catalog = json.loads((SPEC / "syllabary.json").read_text())
cases = {
    "6x6": ("S", 600, 600),
    "3x3": ("S vj i hj mu", 300, 300),
    "3x6": ("S hj mu", 300, 600),
    "6x3": ("S vj ku", 600, 300),
    "1.5x3": ("BS S hj i hj ku hj chi ES vj na", 150, 300),
    "3x1.5": ("S vj ku vj i vj chi hj ka", 300, 150),
    "6x2": ("S", 600, 600),
}


def render(font, text, size):
    raw = subprocess.check_output(
        [
            "hb-view",
            font,
            "--margin=0",
            f"--font-size={size}",
            "-O",
            "png",
            "-u",
            ",".join(f"{ord(c):X}" for c in text),
        ],
        timeout=40,
    )
    return Image.open(io.BytesIO(raw)).convert("RGB")


def mask(im):
    b = ImageOps.invert(im.convert("L")).point(lambda x: 255 if x > 128 else 0)
    assert b.getbbox()
    return b.crop(b.getbbox()).resize((320, 320), Image.Resampling.NEAREST)


def score(path, got):
    # Specify the viewport before rasterization. Resizing resvg's default
    # integer viewport clips fractional viewBoxes (e.g. ju_1.5x3).
    raw = path.read_text()
    _, _, w, h = map(float, ET.fromstring(raw).attrib["viewBox"].split())
    raw = raw.replace("<svg ", f'<svg width="650" height="{round(650 * h / w)}" ', 1)
    im = Image.open(
        io.BytesIO(resvg_py.svg_to_bytes(svg_string=raw, background="white"))
    )
    a, b = mask(im), mask(got)
    return (
        ImageChops.darker(a, b).histogram()[255]
        / ImageChops.lighter(a, b).histogram()[255]
    )


def verify(edition, art):
    folder = root / edition
    family = {"study": "Maya Witten", "r4": "Maya Witten R4"}[edition]
    font = folder / (family.replace(" ", "") + ".ttf")
    from assembly.check import check as check_assembly
    check_assembly(folder, font, {})
    data = json.loads((folder / "witten.json").read_text())
    signs = [
        x for x in catalog["signs"] if edition == "study" or x["status"] != "private"
    ]
    for p in (font, folder / "source.ttf"):
        ots.sanitize(str(p), check=True)
    tt = TTFont(font, checkChecksums=2)
    assert tt["name"].getDebugName(1) == tt["name"].getDebugName(4) == family
    assert tt["OS/2"].fsType == 0
    assert abs(tt["head"].fontRevision - 0.1) < 0.00001
    name = tt["name"].getDebugName
    assert name(5) == "Version 0.1" and name(3).endswith(" 0.1")
    assert name(9) == "Tommy Witten" and "Tommy Witten" in name(10)
    assert "Tommy Witten" in name(0) and "Steve McDonald" in name(0)
    assert "SIL OPEN FONT LICENSE" in name(13)
    assert name(14) == "https://openfontlicense.org/"
    assert tt["name"].getDebugName(6) == font.stem
    em = tt["head"].unitsPerEm
    assert em == (850 if edition == "study" else 1000)
    assert tt["hhea"].ascent - tt["hhea"].descent == em
    top = 2 * (tt["hhea"].ascent - 600)
    cmap = tt.getBestCmap()
    ids = {s["id"]: s["cp"] for s in data["signs"]}
    assert set(cmap) == {s["cp"] for s in signs} | set(range(0x1D2E0, 0x1D2F4)) | set(
        CP.values()
    ) | {32, 88}
    hbfont = hb.Font(hb.Face(font.read_bytes()))

    def check(text, width=600):
        buf = hb.Buffer()
        buf.add_codepoints(list(map(ord, text)))
        buf.guess_segment_properties()
        hb.shape(hbfont, buf)
        assert sum(p.x_advance for p in buf.glyph_positions) == width, text
        names = [tt.getGlyphName(g.codepoint) for g in buf.glyph_infos]
        assert not any(n.startswith((".notdef", "ctrl")) for n in names), names
        assert not any(n.startswith(("pending", "first")) for n in names)
        return [n for n in names if n not in ("skip", "quadrat") and not n.startswith("at")]

    for name, cp in ids.items():
        for t in [""] + TRANS:
            assert check(chr(cp) + (chr(CP[t]) if t else "")) == [
                name + ("." + t if t else "")
            ]
    for a in ids.values():
        for b in ids.values():
            for op in ("hj", "vj"):
                text = chr(a) + chr(CP[op]) + chr(b)
                names = check(text)
                assert [n.split(".")[0] for n in names] == [cmap[a], cmap[b]]
    # A third bu used to shrink the row vertically or the column horizontally.
    for op in ("hj", "vj"):
        for count in range(1, 7):
            text = chr(CP[op]).join([chr(ids["bu"])] * count)
            names = check(text)
            assert len(names) == count
            w, h = (600 // count, 600) if op == "hj" else (600, 600 // count)
            for name in names:
                g = tt["glyf"][name]
                for extent, target in ((g.xMax - g.xMin, w), (g.yMax - g.yMin, h)):
                    assert abs(extent - 0.96 * target) <= 1, (name, extent, target)
    if edition == "study":
        block = "".join(chr(cp) for cp in (ids["ba"], CP["hj"], ids["la"], CP["vj"], ids["ma"]))
        assert [g.split(".")[0] for g in check(block)] == ["ba", "la", "ma"]
        boxes = [tuple(map(round, cell["box"])) for cell in layout(block, data)]
        assert not data.get("quadrats"), "Unexpected sign-specific layout"
        assert boxes == [(0, 0, 300, 600), (300, 300, 300, 300), (300, 0, 300, 300)]
        render(font, block, 500).save(root / "balama.png")
    samples = []
    for s in signs + [
        dict(id="num" + str(n), files={"6x2": f"{n}_6x2.svg"}) for n in range(6)
    ]:
        for size, f in s["files"].items():
            pattern, w, h = cases[size]
            text = "".join(
                chr(({**CP, **ids, "S": ids[s["id"]]})[t]) for t in pattern.split()
            )
            assert check(text)[0].split(".")[0] == s["id"]
            item = layout(text, data)[0]
            assert item["variant"] == s["id"] + "_" + (
                "6x6" if size == "6x2" else size.replace(".", "p")
            )
            samples.append((f, text, w, h))
    scores = {}
    for i in range(0, len(samples), 6):
        batch = samples[i : i + 6]
        text = "".join(x[1] for x in batch)
        check(text, len(batch) * 600)
        img = render(font, text, 2 * em)
        assert img.size == (1200 * len(batch), 2 * em)
        for j, (f, _, w, h) in enumerate(batch):
            got = img.crop((j * 1200, top, j * 1200 + w * 2, top + h * 2))
            scores[f] = score(art / f, got)
    if edition == "study":
        assert set(scores) == set(catalog["sha256"])
    stats = dict(
        glyphs=len(tt.getGlyphOrder()),
        bytes=font.stat().st_size,
        signs=len(signs),
        drawings=len(scores),
        pairs=2 * len(ids) ** 2,
        orientations=8 * len(ids),
        mean=statistics.mean(scores.values()),
        minimum=min(scores.values()),
    )
    print(
        edition, stats, sorted(scores.items(), key=lambda pair: pair[1])[:8], flush=True
    )
    (folder / "checks.json").write_text(
        json.dumps(dict(stats, overlap=scores), indent=2)
    )
    return scores


if __name__ == "__main__":
    scores = [verify(name, Path(sys.argv[1])) for name in ("r4", "study")]
    assert all(v > 0.85 for group in scores for v in group.values())
