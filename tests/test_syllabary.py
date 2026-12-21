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
    assert {r["status"] for r in rows} == {"reviewed", "pilot", "private", "matched"}
    assert sum(r["status"] == "private" for r in rows) == 50
    assert {r["id"]: r["cp"] for r in rows if r["status"] == "matched"} == {
        "ch_a": 0x1569A, "ju": 0x15656, "ke": 0x155A8, "ko": 0x1557F,
        "mi": 0x15547, "ni": 0x15507, "pi": 0x1555B, "tz_o": 0x15671,
        "xa": 0x1551E, "yo": 0x1567A,
        "a": 0x15642, "che": 0x156D7, "li": 0x156BD, "ti": 0x156C5,
        "bi": 0x1556F, "ha": 0x155EB, "k_i": 0x1562C, "ka_square": 0x1564A,
        "pe": 0x155FF, "tzi": 0x15681, "cha": 0x15515,
        "ch_o": 0x155FB, "chu": 0x15692, "k_a": 0x15594,
        "lu": 0x1558F, "ma": 0x15650, "no": 0x1550E,
    }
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
        assert square["status"] == ("matched" if name == "ka" else "private")
        assert set(square["files"]) == {"6x6", "3x3"}
        assert set(square["files"]).isdisjoint(signs[name]["files"])


def test_reviewed_variant_requires_specific_approval(monkeypatch):
    from proof_syllabary import catalog, reviewed_numbers

    review = json.loads((SPEC / "witten_thompson.json").read_text())
    square = next(s for s in catalog["signs"] if s["id"] == "ka_square")
    assert reviewed_numbers(review)["ka_square"] == "T738"
    monkeypatch.setitem(square["evidence"], "thompson", "T0738a")
    with pytest.raises(ValueError, match="Stale visual review for ka_square"):
        reviewed_numbers(review)
    monkeypatch.delitem(square, "visualReview")
    with pytest.raises(ValueError, match="Review R4 conflict for ka_square"):
        reviewed_numbers(review)


def test_reviewed_r4_choices(monkeypatch):
    from proof_syllabary import catalog, reviewed_numbers

    review = json.loads((SPEC / "witten_thompson.json").read_text())
    signs = {s["id"]: s for s in catalog["signs"]}
    numbers = reviewed_numbers(review)
    assert numbers["ma"] == "T74" and numbers["no"] == "T134"
    for key in ("ho", "tz_i"):
        assert signs[key]["status"] == "private"
        assert signs[key]["cp"] == int(review["decisions"][key]["studyCode"][2:], 16)
    monkeypatch.setitem(signs["ma"]["visualReview"], "scalar", "U+1550A")
    with pytest.raises(ValueError, match="Stale visual review for ma"):
        reviewed_numbers(review)
