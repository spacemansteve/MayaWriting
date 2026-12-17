"""Read only project metadata and the pinned R4 appendix. No artwork import."""

import argparse, ast, csv, hashlib, json, re, subprocess
import xml.etree.ElementTree as ET
from collections import Counter, defaultdict
from pathlib import Path


def dart(path, marker):
    s = path.read_text().split(marker, 1)[1].split("];", 1)[0]
    s = re.sub(r"/\*.*?\*/", "", s, flags=re.S)
    s = re.sub(r"//[^\n]*", "", s).replace("<String>", "")
    s = re.sub(r":\s*(true|false)\b", lambda m: ": " + m[1].title(), s)
    return ast.literal_eval(s + "]")


def read_app(app):
    meta = app / "lib/metadata"
    main = dart(meta / "glyphs_list.dart", "var glyphMaps = ")
    carter = dart(
        meta / "carter_glyphs.dart", "final carterGlyphMaps = <Map<String, dynamic>>"
    )
    return main + carter


def appendix(pdf):
    digest = hashlib.sha256(pdf.read_bytes()).hexdigest()
    if digest != "3925c559629f0d9b2c6c2a23dd08f742698f3d261e84bcd89a702683d15fb66b":
        raise ValueError("Expected L2/26-145R4, see spec/README.md")
    xml = subprocess.check_output(
        ["pdftotext", "-f", "74", "-l", "154", "-bbox", str(pdf), "-"]
    )
    rows = {}
    for page, element in enumerate(ET.fromstring(xml).findall(".//{*}page"), 74):
        words = [
            (round(float(w.get("xMin"))), round(float(w.get("yMin"))), w.text)
            for w in element.findall("{*}word")
        ]
        starts = sorted(
            (y, t) for x, y, t in words if x == 70 and re.fullmatch("15[56]..", t)
        )
        for j, (y, code) in enumerate(starts):
            end = starts[j + 1][0] if j + 1 < len(starts) else 560
            line = sorted((v, x, t) for x, v, t in words if y <= v < end)
            (pallan,) = [t for v, x, t in line if x == 320 and v == y]
            ids = " ".join(t for v, x, t in line if 460 <= x < 530)
            assert ids and code not in rows
            rows[code] = dict(pallan=pallan, page=page, thompson=ids, y=y)
    assert list(rows) == [f"{c:X}" for c in range(0x15500, 0x156DD)]
    return rows


def norm(t):
    m = re.fullmatch(r"T0*(\d+)([a-z]?)", t)
    return "T" + str(int(m[1])) + m[2] if m else None


def vector_files(app):
    families = defaultdict(dict)
    for f in sorted((app / "assets/images/glyphs/Witten").glob("*.svg")):
        stem, size = f.stem.rsplit("_", 1)
        if stem in ("placeholder", "i.orig") or stem.isdigit():
            continue
        assert re.fullmatch(r"[a-z]+_?[aeiou]|[aeiou]", stem), stem
        reading = stem.replace("b_", "b", 1).replace("_", "'")
        if f.name == "tzi_x3.svg":
            size = "3x3"
        assert size not in families[reading]
        families[reading][size] = f.name
    return families


def match(rows, app):
    groups = defaultdict(list)
    for code, row in rows.items():
        key = norm(row["thompson"])
        if key:
            groups[key].append(code)
    # Separate whole alternatives from compounds. Never split at a colon,
    # dot or bracket. Keep the complete original cell for review.
    alternatives = defaultdict(list)
    for code in [
        "1550E",
        "1552F",
        "15569",
        "1557D",
        "155EE",
        "155FC",
        "15653",
        "156A0",
        "156B9",
        "156C1",
    ]:
        for t in re.split("[ /,]+", rows[code]["thompson"]):
            k = norm("T" + t if t.isdigit() else t)
            if k:
                alternatives[k].append(code)
    result = []
    for x in read_app(app):
        ts = x["tnumber"]
        keys = [norm(t) for t in ts]
        candidates = sorted({cp for t in keys for cp in groups.get(t, [])})
        status = "no-id" if not ts else "unresolved"
        if candidates:
            status = "single-cell" if len(ts) == len(candidates) == 1 else "ambiguous"
        other = {cp for t in keys for cp in alternatives.get(t, [])}
        if other:
            status = (
                "ambiguous"
                if candidates or len(ts) > 1 or len(other) > 1
                else "complex-cell"
            )
            candidates = sorted(set(candidates) | other)
        if x["name"].isdigit() and "number" in x["tags"]:
            candidates = [f"{0x1D2E0 + int(x['name']):X}"]
            status = "numeral"
        result.append((x, status, candidates))
    return result


def calendar(app):
    src = (app / "lib/metadata/kettunen_helmke_calendar_glyphs.dart").read_text()
    signs = re.findall(
        r'\.\.\._signs\("(\w+)", "(\w+)", "([^"]+)", (\d+), (\d+), (\d+)\)', src
    )
    assert len(signs) == 39
    for system, key, label, index, n, page in signs:
        for variant in range(1, int(n) + 1):
            name = f"{system}_{key}_{variant:02}"
            yield dict(
                name=name,
                filename=f"assets/images/glyphs/KandH/{name}.png",
                calendar=label,
                tnumber=[],
                phonetic=[],
                logographic=[],
                license=[],
            )


def write_csv(out, name, records):
    with (out / name).open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(records[0]))
        w.writeheader()
        w.writerows(records)


def main(app, pdf, out):
    app = app.resolve()
    if out.resolve().is_relative_to(app) or out.resolve().is_relative_to(
        (app / "assets").resolve()
    ):
        raise ValueError("Choose output outside app and assets")
    out.mkdir(parents=True, exist_ok=True)
    rows = appendix(pdf)
    a = match(rows, app)
    for x in calendar(app):
        if x["name"].startswith("tzolkin_ajaw_"):
            a.append((x, "calendar-example", ["15527"]))
        elif x["name"].startswith("haab_mak_"):
            a.append((x, "calendar-sequence", ["1566C", "156F1", "15504"]))
        else:
            a.append((x, "calendar-unresolved", []))
    assert (
        rows["15527"]["pallan"] == "D1"
        and rows["1566C"]["pallan"] == "P16"
        and rows["15504"]["pallan"] == "A5"
    )
    ids = Counter(x["name"] for x, s, c in a)
    regions = json.loads((app / "infix_regions.json").read_text())["glyphs"]
    region = {i["glyph_id"]: i["category"] for i in regions}
    by_sound = defaultdict(list)
    raster = []

    def codes(c):
        return " ".join("U+" + cp for cp in c)

    def refs(c):
        return " | ".join(
            f"{rows[k]['pallan']} p.{rows[k]['page']} {rows[k]['thompson']}"
            for k in c
            if k in rows
        )

    for i, (x, s, c) in enumerate(a, 1):
        path = app / x["filename"]
        assert path.is_file(), path
        if c and s in ("single-cell", "ambiguous", "complex-cell"):
            for t in x["phonetic"]:
                by_sound[t].append((x, s, c))
        raster.append(
            dict(
                row=i,
                id=x["name"],
                file=x["filename"],
                status=s,
                scalars=codes(c),
                R4=refs(c),
                app_T=" | ".join(x["tnumber"]),
                phonetic=" | ".join(x["phonetic"]),
                logographic=" | ".join(x["logographic"]),
                calendar=x.get("calendar", ""),
                duplicate_id=ids[x["name"]] > 1,
                composition_ready=x.get("compositionReady", True),
                affix=x.get("affix", False),
                orientation=x.get("orientation", ""),
                rotatable=x.get("rotatable", False),
                region=region.get(x["name"], "") if ids[x["name"]] == 1 else "check ID",
                license_field=" | ".join(x.get("license", []))
                or "unspecified in record",
                sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
            )
        )
    write_csv(out, "raster.csv", raster)
    write_csv(
        out,
        "r4.csv",
        [
            dict(
                scalar="U+" + k,
                pallan=v["pallan"],
                page=v["page"],
                thompson=v["thompson"],
            )
            for k, v in rows.items()
        ],
    )
    vectors = []
    families = vector_files(app)
    art = app / "assets/images/glyphs/Witten"
    for reading, files in families.items():
        leads = by_sound[reading]
        candidates = sorted({k for _, _, c in leads for k in c})
        vectors.append(
            dict(
                reading=reading,
                status="reading-only" if leads else "unresolved",
                candidates=codes(candidates),
                R4=refs(candidates),
                via=" | ".join(x["name"] for x, _, _ in leads),
                variants=" | ".join(files.values()),
            )
        )
    for n in range(6):
        f = f"{n}_6x2.svg"
        assert (art / f).exists()
        vectors.append(
            dict(
                reading=str(n),
                status="numeric-filename",
                candidates=codes([f"{0x1D2E0 + n:X}"]),
                R4="Table 4 p.8",
                via="",
                variants=f,
            )
        )
    write_csv(out, "vector.csv", vectors)
    (out / "svg-sha256.txt").write_text(
        "".join(
            f"{hashlib.sha256(f.read_bytes()).hexdigest()}  {f.name}\n"
            for f in sorted(art.glob("*.svg"))
        )
    )
    print(len(raster), Counter(x["status"] for x in raster))
    print(
        "distinct simple",
        len({x["scalars"] for x in raster if x["status"] == "single-cell"}),
    )
    print(
        "simple by source",
        Counter(x["attribution"] for x, s, c in a if s == "single-cell"),
    )
    print("vector", Counter(x["status"] for x in vectors))
    print(
        "all scalar candidates",
        len(
            set(
                k
                for x, s, c in a
                if s in ("single-cell", "complex-cell", "ambiguous")
                for k in c
            )
        ),
    )
    print(
        "multiple readings",
        [(x["reading"], x["candidates"]) for x in vectors if " " in x["candidates"]],
    )
    print("complete SVG sets", sum(len(v) == 6 for v in families.values()))
    print(
        "regions", Counter(x["region"] for x in raster if x["status"] == "single-cell")
    )
    print("number of files", len(set(x["file"] for x in raster)))
    from review import render

    render(app, pdf, out, rows, a, families, by_sound)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    for name in ("app", "pdf", "out"):
        cli.add_argument(name, type=Path)
    args = cli.parse_args()
    main(args.app, args.pdf, args.out)
