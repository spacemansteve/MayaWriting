import json
import os

import pytest
import uharfbuzz as hb
from fontTools.pens.areaPen import AreaPen
from fontTools.ttLib import TTFont

from mot import CP, TRANS, art_matrix, layout, svg, variant
from mot.font import compile_font


def test_choice():
    sizes = ["6x6", "3x6", "6x3", "3x3", "1.5x3", "3x1.5"]
    s = {"variants": dict(zip(sizes, sizes))}
    assert variant(s, "", 300, 600) == "3x6"
    assert variant(s, "mr90", 300, 600) == "6x3"
    assert variant(s, "r180", 150, 300) == "1.5x3"
    assert variant(s, "mh", 300, 150) == "3x1.5"
    assert variant(s, "", 600, 200) == "6x3"
    assert (
        variant({"variants": {"3x6": "comb", "1.5x3": "small"}}, "", 600, 600) == "comb"
    )
    assert art_matrix(s, "", 600, 600, [0, 0, 300, 600]) == pytest.approx(
        (0.96, 0, 0, 0.96, 156, 12)
    )


@pytest.fixture(scope="module")
def pilot(tmp_path_factory):
    if not os.getenv("WITTEN_ART"):
        pytest.skip("Run test_witten.sh with the Witten artwork for integration checks")
    from witten import build

    root = tmp_path_factory.mktemp("witten")
    build(os.environ["WITTEN_ART"], root)
    return (
        root,
        json.loads((root / "witten.json").read_text()),
        TTFont(root / "MayaWittenPilot.ttf"),
    )


def test_inventory(pilot):
    root, data, tt = pilot
    assert tt["name"].getDebugName(1) == "Maya Witten Pilot"
    assert tt["OS/2"].fsType == 0
    assert abs(tt["head"].fontRevision - 0.1) < 0.00001
    name = tt["name"].getDebugName
    assert name(5) == "Version 0.1" and name(3).endswith(" 0.1")
    assert name(9) == "Tommy Witten" and "Tommy Witten" in name(10)
    assert "Tommy Witten" in name(0) and "Steve McDonald" in name(0)
    assert "SIL OPEN FONT LICENSE" in name(13)
    assert name(14) == "https://openfontlicense.org/"
    assert tt["name"].getDebugName(6) == "MayaWittenPilot"
    assert len(data["drawings"]) == 50
    assert set(tt.getBestCmap()) == set(CP.values()) | {
        32,
        88,
        0x15501,
        0x15504,
        0x15550,
        0x15559,
        0x15595,
        0x15532,
    } | set(range(0x1D2E0, 0x1D2F4))
    assert tt["name"].getDebugName(9) == "Tommy Witten"
    assert {k for k in data["drawings"] if k.startswith("ka_")} == {
        "ka_3x6",
        "ka_1p5x3",
    }
    for n in range(1, 20):
        assert tt["glyf"]["num" + str(n)].numberOfContours == n // 5 + n % 5
    gs = tt.getGlyphSet()
    for sign in data["signs"]:
        for t in [""] + TRANS:
            name = sign["id"] + ("." + t if t else "")
            pen = AreaPen(gs)
            gs[name].draw(pen)
            assert pen.value < 0
    from witten import apply_font_license

    compile_font(root / "source.ttf", root / "witten.json", root / "rebuild.ttf")
    apply_font_license(root / "rebuild.ttf")
    assert (root / "rebuild.ttf").read_bytes() == (root / "MayaWittenPilot.ttf").read_bytes()


def test_real_layout(pilot):
    root, data, tt = pilot
    font = hb.Font(hb.Face((root / "MayaWittenPilot.ttf").read_bytes()))

    def check(cps, names):
        text = "".join(map(chr, cps))
        assert [p["variant"] for p in layout(text, data)] == names
        assert svg(text, data).count("<path") == len(names)
        buf = hb.Buffer()
        buf.add_codepoints(cps)
        buf.guess_segment_properties()
        hb.shape(font, buf)
        total = 0
        boxes = []
        for i, p in zip(buf.glyph_infos, buf.glyph_positions):
            name = tt.getGlyphName(i.codepoint)
            if name != "skip":
                assert not name.startswith(("ctrl", ".notdef"))
                g = tt["glyf"][name]
                x, y = total + p.x_offset, p.y_offset
                boxes.append((x + g.xMin, y + g.yMin, x + g.xMax, y + g.yMax))
            total += p.x_advance
        assert total == 600 and len(boxes) == len(names)
        for (l, b, r, t), item in zip(boxes, layout(text, data)):
            x, y, w, h = item["box"]
            assert x <= l < r <= x + w and y <= b < t <= y + h

    check([0x15532, 0x156F1, 0x15532, 0x156F1, 0x15559], ["mu_6x3", "mu_6x3", "ku_6x3"])
    check([0x15550, 0x156F5, 0x156F0, 0x15504], ["i_6x3", "ka_3x6"])
    check([0x15501, 0x156F1, 0x15595], ["na_6x3", "chi_6x3"])
    check([0x15504], ["ka_3x6"])


def test_artwork_change(tmp_path, pilot):
    from witten import build

    src = tmp_path / "svg"
    src.mkdir()
    (src / "0_6x2.svg").write_text("unreviewed")
    with pytest.raises(ValueError, match="artwork changed"):
        build(src, tmp_path / "output")
    assert not (tmp_path / "output").exists()
