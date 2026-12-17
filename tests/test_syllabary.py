"""Inventory and isolation checks independent of the user's SVG directory."""

import json

import pytest

from witten import SPEC
from mot import Invalid, parse, parse_for_font, sign, study_code, variant


def test_catalog():
    catalog = json.loads((SPEC / "syllabary.json").read_text())
    rows = catalog["signs"]
    assert (
        len(rows) == len({r["cp"] for r in rows}) == len({r["id"] for r in rows}) == 92
    )
    assert len({r["reading"] for r in rows}) == 89
    assert {r["id"] for r in rows if r["status"] == "reviewed"} == {
        "bu", "je", "ji", "k_u", "ki", "lo", "mo", "pu", "xo"
    }
    assert {r["status"] for r in rows} == {"reviewed", "pilot", "private"}
    files = [f for r in rows for f in r["files"].values()]
    assert len(files) == len(set(files)) == 437
    assert set(catalog["sha256"]) == set(files) | {f"{n}_6x2.svg" for n in range(6)}
    for row in rows:
        if row["status"] == "private":
            assert study_code(row["cp"]) and not sign(row["cp"])
        else:
            assert sign(row["cp"]) and row["evidence"]["scalar"] == f"U+{row['cp']:X}"
            assert row["candidates"] == [row["evidence"]["scalar"]]
        for size, file in row["files"].items():
            w, h = map(float, size.split("x"))
            assert variant({"variants": row["files"]}, "", 100 * w, 100 * h) == file


def test_study_scope():
    data = {"signs": [{"cp": 0xE000}], "study": True}
    assert parse_for_font(chr(0xE000), data)[0].op == "E000"
    with pytest.raises(Invalid):
        parse(chr(0xE000))
    with pytest.raises(Invalid):
        parse_for_font(chr(0xE001), data)
    with pytest.raises(Invalid):
        parse_for_font(chr(0xE000), dict(data, study=False))


def test_alternates():
    signs = {
        r["id"]: r for r in json.loads((SPEC / "syllabary.json").read_text())["signs"]
    }
    for name in ["ka", "je", "ji"]:
        square = signs[name + "_square"]
        assert square["status"] == "private"
        assert set(square["files"]) == {"6x6", "3x3"}
        assert set(square["files"]).isdisjoint(signs[name]["files"])
