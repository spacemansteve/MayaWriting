"""Build a private, offline comparison from the pinned R4 proposal."""
import base64
import hashlib
import json
from pathlib import Path
import subprocess
import sys

from audit import appendix

ROOT = Path(__file__).resolve().parents[1]
CANDIDATES = {
    "ch_o": ["155FB", "15609"],
    "chu": ["15690", "15692"],
    "ho": ["155D3", "155D5"],
    "k_a": ["15594"],
    "lu": ["1558F"],
    "ma": ["1550A", "15650"],
    "no": ["1550E"],
    "tz_i": ["15622"],
}


def uri(mime, raw):
    return "data:image/" + mime + ";base64," + base64.b64encode(raw).decode()


def cell(pdf, code, row, left, width):
    # R4 Appendix B, points inside the table rules. Two rows are taller.
    height = {"1558F": 77, "15650": 66}.get(code, 57)
    page = str(row["page"])
    raw = subprocess.check_output([
        "pdftoppm", "-png", "-singlefile", "-r", "576",
        "-f", page, "-l", page, "-x", str(left * 8), "-y", str((row["y"] - 1) * 8),
        "-W", str(width * 8), "-H", str(height * 8), str(pdf),
    ])
    return uri("png", raw)


def build(pdf):
    chart = appendix(pdf)
    decisions = json.loads((ROOT / "spec/witten_thompson.json").read_text())["decisions"]
    catalog = json.loads((ROOT / "spec/syllabary.json").read_text())
    signs = {s["id"]: s for s in catalog["signs"]}
    entries = []
    for key, codes in CANDIDATES.items():
        s, review = signs[key], decisions[key]
        assert review["status"] == "Confirmed"
        # Preserve the pre-review codes when reproducing this historical comparison.
        drawings = []
        for size in ["6x6", "6x3", "3x6", "3x3", "3x1.5", "1.5x3"]:
            if size not in s["files"]:
                continue
            name = s["files"][size]
            raw = (ROOT / "artwork/witten" / name).read_bytes()
            assert hashlib.sha256(raw).hexdigest() == review["drawings"][name]
            drawings.append(dict(size=size.replace("x", "×"), file=name, src=uri("svg+xml", raw)))
        assert len(drawings) == len(s["files"])
        choices = []
        for code in codes:
            row = chart[code]
            choices.append(dict(code="U+" + code, **row, glyph=cell(pdf, code, row, 120, 54),
                                sample=cell(pdf, code, row, 177, 74)))
        entries.append(dict(id=key, reading=s["reading"], number=review["thompson"],
                            current=review["studyCode"], drawings=drawings, choices=choices))
    html = Path(__file__).with_name("compare_witten.html").read_text()
    out = ROOT / "notebook/r4-review.html"
    out.write_text(html.replace("@@ENTRIES@@", json.dumps(entries)))
    print(out, out.stat().st_size)


if __name__ == "__main__":
    build(Path(sys.argv[1]))
