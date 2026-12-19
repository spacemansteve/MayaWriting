"""Check absolute origins and true extents, including zero-advance marks."""

import json
import subprocess
import sys
from pathlib import Path

import ots
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from mot import CP, TRANS, layout
from mot.assembly import GUIDE, templates


def check(study, font, examples):
    data = json.loads((study / "witten.json").read_text())
    codes = CP | {s["id"]: s["cp"] for s in data["signs"]}
    tt = TTFont(font)
    ots.sanitize(str(font), check=True)
    preview = tt["name"].getDebugName(1) == "Maya Witten Assembly"
    assert tt.getBestCmap().keys() == (
        set(codes.values()) | {32, 88} | ({GUIDE} if preview else set())
    )
    partner = "tu" if data["study"] else "ku"
    ot = hb.Font(hb.Face(font.read_bytes()))
    count = 0
    native_cases = []

    def inspect(expr, expected, width, rows):
        actual = []
        cursor = 0
        for name, dx, dy, adv in rows:
            if name not in ("skip", "quadrat") and not name.startswith("at"):
                actual.append((name, cursor + dx, dy))
            cursor += adv
        assert actual == expected and cursor == width, (
            expr,
            actual,
            expected,
            cursor,
            width,
        )

    def verify(expr, native=False):
        nonlocal count
        text = "".join(chr(codes[k]) for k in expr.split())
        cells = layout(text, data)
        expected = []
        for cell in cells:
            x, y, w, h = map(round, cell["box"])
            stem = cell["id"] + ("." + cell["transform"] if cell["transform"] else "")
            suffix = f".{w}x{h}"
            name = (
                stem
                + ("" if w == h == 600 else suffix)
                + (".red" if cell["color"] else "")
            )
            g = tt["glyf"][name]
            assert 0 <= g.xMin < g.xMax <= w and 0 <= g.yMin < g.yMax <= h, (expr, name)
            if not name.startswith("num"):
                assert (
                    abs(g.xMax - g.xMin - 0.96 * w) <= 1.01
                    and abs(g.yMax - g.yMin - 0.96 * h) <= 1.01
                )
            expected.append((name, x, y))
            if cell["damage"]:
                expected.append((f"mask{cell['damage']}" + suffix, x, y))
        width = 600 * len({round(c["box"][0]) // 600 for c in cells})
        buf = hb.Buffer()
        buf.add_codepoints(list(map(ord, text)))
        buf.guess_segment_properties()
        hb.shape(ot, buf)
        items = [
            (tt.getGlyphName(g.codepoint), p.x_offset, p.y_offset, p.x_advance)
            for g, p in zip(buf.glyph_infos, buf.glyph_positions)
        ]

        inspect(expr, expected, width, items)
        if native:
            native_cases.append((text, expr, expected, width))
        count += 1

    # Keep a frozen corpus so deleting a template cannot also delete its test.
    baseline = Path(__file__).resolve().parents[1] / "tests/assembly_patterns.txt"
    corpus = set(baseline.read_text().splitlines())
    if not data["study"]:
        corpus = {pat for pat in corpus if "=" not in pat}
    for pat in sorted(corpus | set(templates(data))):
        verify(
            " ".join(
                {"S": "bu", "T": partner + " mr90 cm", "D": "d4"}.get(k, k.lstrip("="))
                for k in pat.split()
            ),
            True,
        )
    for expr in examples.values():
        for part in expr.split(" space "):
            verify(part, True)
    for a in data["signs"]:
        key = a["id"]
        verify(key)
        for transform in TRANS:
            verify(f"{key} {transform} cm hj {partner}")
        for b in data["signs"]:
            for join in ("hj", "vj"):
                verify(f"{key} {join} {b['id']}")
    for mask in range(1, 16):
        verify(f"bu d{mask} vj {partner} d{mask}", True)
    verify(f"bu hj {partner} na vj ku", True)
    # hb-shape shapes each line independently. Load the font once per engine.
    for engine in ["ot", "coretext"] if sys.platform == "darwin" else ["ot"]:
        lines = subprocess.check_output(
            ["hb-shape", font, "--shapers=" + engine, "-O", "json", "--text-file=-"],
            input="".join(case[0] + "\n" for case in native_cases).encode(),
        ).splitlines()
        for (_, expr, expected, width), line in zip(native_cases, lines, strict=True):
            rows = [(v["g"], v["dx"], v["dy"], v["ax"]) for v in json.loads(line)]
            inspect(expr, expected, width, rows)
    print(count, "reference layout checks passed")
