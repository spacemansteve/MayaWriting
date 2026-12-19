"""Bounded class-based OpenType compiler. Does not call the reference parser."""

import json
import re
from pathlib import Path

from fontTools.colorLib.builder import buildCOLR, buildCPAL
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.reverseContourPen import ReverseContourPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

from . import COMP, CP, DAMAGE, PROFILE, TRANS, art_matrix, sign, study_code, variant
from .sample import sample


def polygon(paths, w, h):
    pen = TTGlyphPen(None)
    for path in paths:
        for i, (x, y) in enumerate(path):
            (pen.lineTo if i else pen.moveTo)((round(x * w), round(y * h)))
        pen.closePath()
    return pen.glyph()


def latin_x():
    return polygon(
        [
            [
                (0, 0),
                (0.4, 0.5),
                (0, 1),
                (0.2, 1),
                (0.5, 0.63),
                (0.8, 1),
                (1, 1),
                (0.6, 0.5),
                (1, 0),
                (0.8, 0),
                (0.5, 0.37),
                (0.2, 0),
            ]
        ],
        450,
        600,
    )


def save(out, glyphs, widths, cmap, family, fea="", credit=None):
    if len(glyphs) > 65535:
        raise ValueError("glyph budget exceeded")
    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(list(glyphs))
    fb.setupCharacterMap(cmap)
    fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics(
        {k: (widths[k], getattr(g, "xMin", 0)) for k, g in glyphs.items()}
    )
    fb.setupHorizontalHeader(ascent=800, descent=-200)
    fb.setupNameTable(
        dict(
            familyName=family,
            styleName="Regular",
            fullName=family,
            psName=family.replace(" ", ""),
            uniqueFontIdentifier=family + " 1",
        )
    )
    if credit:
        fb.font["name"].setName(credit, 9, 3, 1, 0x409)
        fb.font["name"].setName(
            "Artwork by " + credit + ". Experimental R4 proof.", 10, 3, 1, 0x409
        )
    fb.setupOS2(
        sTypoAscender=800, sTypoDescender=-200, usWinAscent=800, usWinDescent=200
    )
    fb.setupPost()
    fb.setupMaxp()
    fb.font["head"].created = fb.font["head"].modified = 3800000000
    fb.font.recalcTimestamp = False
    if fea:
        addOpenTypeFeaturesFromString(fb.font, fea)
        out.with_suffix(".fea").write_text(fea)
    red = {n: [(n[:-4], 0)] for n in glyphs if n.endswith(".red")}
    if red:
        fb.font["COLR"] = buildCOLR(
            red, version=0, glyphMap=fb.font.getReverseGlyphMap()
        )
        fb.font["CPAL"] = buildCPAL([[(0.75, 0.12, 0.05, 1.0)]])
    fb.save(out)


def source(folder, extra=0):
    folder = Path(folder)
    folder.mkdir(exist_ok=True, parents=True)
    data = sample(extra)
    (folder / "sample.json").write_text(json.dumps(data, indent=2))
    glyphs = {".notdef": polygon([[(0, 0), (0, 1), (1, 1), (1, 0)]], 400, 600)}
    for s in data["signs"] + list(data["ligatures"].values()):
        w, h = s["size"]
        glyphs[s["glyph"]] = polygon(s["paths"], 100 * w, 100 * h)
    save(
        folder / "source.ttf",
        glyphs,
        dict.fromkeys(glyphs, 600),
        {s["cp"]: s["glyph"] for s in data["signs"]},
        "MOT Source",
    )


# Signed permutation matrices in TrueType order.
MATRICES = {
    "": (1, 0, 0, 1),
    "r90": (0, -1, 1, 0),
    "r180": (-1, 0, 0, -1),
    "r270": (0, 1, -1, 0),
    "mh": (-1, 0, 0, 1),
    "mr90": (0, 1, 1, 0),
    "mr180": (1, 0, 0, -1),
    "mr270": (0, -1, -1, 0),
}


def outline(src, name, t, w, h):
    g = src["glyf"][name]
    g.recalcBounds(src["glyf"])
    a, b, c, d = MATRICES[t]
    sx = g.xMax - g.xMin
    sy = g.yMax - g.yMin
    if min(sx, sy) <= 0:
        raise ValueError("empty source outline " + name)
    dx = w * (a < 0 or c < 0)
    dy = h * (b < 0 or d < 0)
    a, b, c, d = a * w / sx, b * h / sx, c * w / sy, d * h / sy
    pen = TTGlyphPen(None)
    target = ReverseContourPen(pen) if a * d < b * c else pen
    gs = src.getGlyphSet()
    rec = DecomposingRecordingPen(gs)
    gs[name].draw(rec)
    x = src["hmtx"][name][1]
    rec.replay(
        TransformPen(
            target, (a, b, c, d, dx - a * x - c * g.yMin, dy - b * x - d * g.yMin)
        )
    )
    return pen.glyph()


def sized(src, s, t, w, h):
    if "variants" not in s:
        return outline(src, s["glyph"], t, w, h)
    name = variant(s, t, w, h)
    g = src["glyf"][name]
    matrix = art_matrix(s, t, w, h, (g.xMin, g.yMin, g.xMax, g.yMax))
    pen = TTGlyphPen(None)
    target = ReverseContourPen(pen) if t.startswith("m") else pen
    src.getGlyphSet()[name].draw(TransformPen(target, matrix))
    return pen.glyph()


def validate(data, src):
    if (
        data["version"] not in (1, 2)
        or data["profile"] != PROFILE["revision"]
        or not data["provenance"]
    ):
        raise ValueError("metadata version or provenance")
    ids = set()
    codes = set()

    def check(s):
        name = s["id"]
        if (
            not re.fullmatch("[a-zA-Z][a-zA-Z0-9_]{0,30}", name)
            or name in ids
            or name.startswith(("ctrl", "mask"))
            or name in ("skip", "latinX", "space")
            or s["glyph"] not in src["glyf"]
        ):
            raise ValueError("invalid ID or source glyph " + name)
        if type(s.get("join_variants", False)) != bool:
            raise ValueError("join_variants must be boolean")
        if type(s.get("fill_cell", False)) != bool:
            raise ValueError("fill_cell must be boolean")
        if data["version"] == 2:
            variants = s.get("variants", {})
            if not isinstance(variants, dict) or not variants:
                raise ValueError("missing default drawing")
            for size, glyph in variants.items():
                if (
                    size not in {"6x6", "3x6", "6x3", "3x3", "1.5x3", "3x1.5"}
                    or glyph not in src["glyf"]
                ):
                    raise ValueError("invalid drawing " + size)
                g = src["glyf"][glyph]
                if (
                    not g.numberOfContours
                    or g.isComposite()
                    or src["hmtx"][glyph][1] != g.xMin
                ):
                    raise ValueError("expected simple source with matching ink bearing")
            if variant(s, "", 600, 600) != s["glyph"]:
                raise ValueError("incorrect default drawing")
            if s.get("frame") is not None:
                l, b, r, top = s["frame"]
                if not 0 <= l < r <= 1000 or not 0 <= b < top <= 1000:
                    raise ValueError("invalid design frame")
        elif "variants" in s:
            raise ValueError("variants require v2")
        ids.add(name)
        for key, lo, hi in [("size", 1, 6), ("weights", 1, 3), ("anchor", 0, 1)]:
            if len(s[key]) != 2 or any(
                not lo <= x <= hi or (key != "anchor" and type(x) != int)
                for x in s[key]
            ):
                raise ValueError(key)

    for s in data["signs"]:
        check(s)
        if (
            type(s["cp"]) != int
            or not (
                sign(s["cp"]) or (data.get("study") is True and study_code(s["cp"]))
            )
            or s["cp"] in codes
        ):
            raise ValueError("sign scalar")
        codes.add(s["cp"])
    if not codes or len(data["ligatures"]) > 128 or len(data["insertions"]) > 128:
        raise ValueError("repertoire or recipe count")
    base = ids.copy()
    for key, s in data["ligatures"].items():
        if len(key.split("/")) != 2 or not set(key.split("/")) <= base:
            raise ValueError("ligature pair")
        check(s)
    for key, (x, y, w, h) in data["insertions"].items():
        if (
            len(key.split("/")) != 2
            or not set(key.split("/")) <= ids
            or not (
                0 <= x < x + w <= 1 and 0 <= y < y + h <= 1 and min(w, h) >= 1 / 600
            )
        ):
            raise ValueError("insertion pair or region")


def damage(mask, w, h):
    paths = []
    for b in range(4):
        if mask & 1 << b:
            x, y = b // 2 * 0.5, (1 - b % 2) * 0.5
            for i in range(5):
                a = x + i * 0.1
                paths.append(
                    [(a, y), (a + 0.06, y + 0.5), (a + 0.1, y + 0.5), (a + 0.04, y)]
                )
    return polygon(paths, w, h)


def compile_font(ttf, metadata, out):
    data = json.loads(Path(metadata).read_text())
    out = Path(out)
    if out.suffix.lower() != ".ttf" or {
        out.resolve(),
        out.with_suffix(".fea").resolve(),
    } & {Path(ttf).resolve(), Path(metadata).resolve()}:
        raise ValueError("choose a separate .ttf output and feature path")
    src = TTFont(ttf)
    validate(data, src)
    # Older manifests (including the pilot) keep the original role compiler.
    if data.get("compiler") == "assembly":
        from .assembly import compile_assembly
        return compile_assembly(src, data, out)
    signs = {s["id"]: s for s in data["signs"] + list(data["ligatures"].values())}
    glyphs = {
        ".notdef": polygon([[(0, 0), (0, 1), (1, 1), (1, 0)]], 400, 600),
        "skip": polygon([], 0, 0),
    }
    widths = {".notdef": 600, "skip": 0}
    cmap = {}
    for k, cp in CP.items():
        name = "ctrl" + k
        cmap[cp] = name
        glyphs[name] = polygon([[(0, 0), (0.5, 1), (1, 0)]], 180, 300)
        widths[name] = 200
    glyphs["latinX"] = latin_x()
    widths.update(latinX=500, space=300)
    glyphs["space"] = polygon([], 0, 0)
    cmap.update({88: "latinX", 32: "space"})
    for name, s in signs.items():
        if "cp" in s:
            cmap[s["cp"]] = name
        for t in [""] + TRANS:
            key = name + ("." + t if t else "")
            glyphs[key] = sized(src, s, t, 600, 600)
            widths[key] = 600
    plain = [k for k in glyphs if k.split(".")[0] in signs]
    for k in plain:
        glyphs[k + ".red"] = glyphs[k]
        widths[k + ".red"] = 600
    defs = ["languagesystem DFLT dflt;", "@S = [" + " ".join(signs) + "];"]
    pre = [
        "sub " + k + " ctrl" + t + " by " + k + "." + t + ";"
        for k in signs
        for t in TRANS
    ]
    pre += [
        "sub " + a + " ctrllj " + b + " by " + v["id"] + ";"
        for key, v in data["ligatures"].items()
        for a, b in [key.split("/")]
    ]
    pre += (
        ["} Recipes;", "lookup Color {"]
        + ["sub " + k + " ctrlcm by " + k + ".red;" for k in plain]
        + ["} Color;"]
    )
    defs.append(
        "lookup Hide { " + " ".join(f"sub ctrl{k} by skip;" for k in CP) + " } Hide;"
    )
    roles = {}
    positions = []
    cache = {}
    decorated = [
        k
        for k in plain + [n + ".red" for n in plain]
        if k not in signs and signs[k.split(".")[0]].get("join_variants", False)
    ]
    if decorated:
        defs.append("@Decor = [" + " ".join(decorated) + "];")
    defs.append("@Damage = [" + " ".join("ctrl" + d for d in DAMAGE) + "];")

    def role(box, first, kind="S"):
        x, y, w, h = box
        key = (box, first, kind)
        if key in roles:
            return roles[key]
        tag = "R" + str(len(roles))
        roles[key] = tag
        names = []
        inputs = {"S": signs, "Decor": decorated, "Damage": DAMAGE}[kind]
        if (
            len(glyphs)
            + len(inputs)
            + (sum(k.endswith(".red") for k in inputs) if kind == "Decor" else 0)
            > 65535
        ):
            raise ValueError("glyph budget exceeded, reduce variants")
        for k in inputs:
            name = k + "." + tag
            if kind == "Damage":
                name = "mask" + k[1:] + "." + tag
                glyphs[name] = damage(int(k[1:]), w, h)
            else:
                base, *mods = k.removesuffix(".red").split(".")
                t = mods[0] if mods else ""
                if (base, t, w, h) not in cache:
                    cache[base, t, w, h] = sized(src, signs[base], t, w, h)
                if k.endswith(".red"):
                    name = k[:-4] + "." + tag + ".red"
                    glyphs[name[:-4]] = cache[base, t, w, h]
                    widths[name[:-4]] = 600 if first else 0
                glyphs[name] = cache[base, t, w, h]
            widths[name] = 600 if first else 0
            names.append(name)
        defs.append(f"@{tag} = [" + " ".join(names) + "];")
        defs.append(f"lookup {tag} {{ sub @{kind} by @{tag}; }} {tag};")
        positions.append(f"pos @{tag} <{x if first else x - 600} {y} 0 0>;")
        return tag

    rules = []

    def pattern(seq, boxes):
        parts = []
        i = 0
        for k in seq.split():
            if k == "Damage":
                parts.append("@Damage' lookup " + role(boxes[i - 1], False, "Damage"))
            elif k == "Decor":
                parts.append("@Decor' lookup " + role(boxes[i], i == 0, "Decor"))
                i += 1
            elif k == "S" or k.startswith("="):
                parts.append(
                    ("@S" if k == "S" else k[1:]) + "' lookup " + role(boxes[i], i == 0)
                )
                i += 1
            else:
                parts.append("ctrl" + k + "' lookup Hide")
        assert i == len(boxes)
        rules.append("sub " + " ".join(parts) + ";")

    full = (0, 0, 600, 600)
    for key, boxes in data.get("quadrats", {}).items():
        left, top, bottom = key.split("/")
        pattern(f"={left} hj ={top} vj ={bottom}", [tuple(b) for b in boxes])
    for key, r in data["insertions"].items():
        a, b = key.split("/")
        rect = tuple(round(600 * x) for x in r)
        pattern(
            f"={a} ij ={b} vj S",
            [
                (0, 300, 600, 300),
                (rect[0], 300 + round(r[1] * 300), rect[2], round(r[3] * 300)),
                (0, 0, 600, 300),
            ],
        )
        # Inner coordinates in the upper half are relative to its bottom edge.
        pattern(f"={a} ij ={b}", [full, rect])

    def split(axis, weights):
        edges = [
            round(600 * sum(weights[:i]) / sum(weights))
            for i in range(len(weights) + 1)
        ]
        return [
            (a, 0, b - a, 600) if axis == "hj" else (0, 600 - b, 600, b - a)
            for a, b in zip(edges, edges[1:])
        ]

    if data["version"] == 2:
        # Four small signs opposite one large sign. These five-sign
        # templates exercise the two smallest hand-drawn size classes.
        for axis, other in [("hj", "vj"), ("vj", "hj")]:
            chain = (" " + axis + " ").join(["S"] * 4)
            boxes = (
                [(150 * i, 300, 150, 300) for i in range(4)] + [(0, 0, 600, 300)]
                if axis == "hj"
                else [(0, 450 - 150 * i, 300, 150) for i in range(4)]
                + [(300, 0, 300, 600)]
            )
            pattern(f"BS {chain} ES {other} S", boxes)
            if axis == "vj":
                pattern(chain + " hj S", boxes)
    for n in range(3, 0, -1):
        for m in range(3, 0, -1):
            left = " vj ".join(["S"] * n)
            right = " vj ".join(["S"] * m)
            if m + n > 2:
                pattern(
                    left + " hj " + right,
                    [
                        (x, y, 300, h)
                        for x, count in [(0, n), (300, m)]
                        for _, y, _, h in split("vj", [3] * count)
                    ],
                )
    for axis, other in [("hj", "vj"), ("vj", "hj")]:
        for n in range(6, 2, -1):
            pattern((" " + axis + " ").join(["S"] * n), split(axis, [3] * n))
        for suffix, weight in [("", 3), (" C1", 1), (" C2", 2), (" C3", 3)]:
            (x, y, w, h), last = split(axis, [weight, 3])
            inner = (
                [(x, y, w // 2, h), (x + w // 2, y, w // 2, h)]
                if other == "hj"
                else [(x, y + h // 2, w, h // 2), (x, y, w, h // 2)]
            )
            for opening, closing in [("BS ", " ES"), ("BS BS ", " ES ES")]:
                pattern(
                    opening
                    + "S "
                    + other
                    + " S"
                    + closing
                    + suffix
                    + " "
                    + axis
                    + " S",
                    inner + [last],
                )
        # Pair contexts ordered by specificity. A postfix override wins
        # over a sign's natural preference on that axis.
        choices = [("S " + c, i) for i, c in enumerate(COMP, 1)]
        for i in (1, 2):
            group = [k for k, v in signs.items() if v["weights"][axis == "vj"] == i]
            if group:
                tag = f"W{axis}{i}"
                defs.append(f"@{tag} = [" + " ".join(group) + "];")
                choices.append(("=@" + tag, i))
        choices.append(("S", 3))
        if decorated:
            choices.append(("Decor", 3))
        for left, i in choices:
            for right, j in choices:
                if "Decor" in (left, right) and (i != 3 or j != 3):
                    continue
                if left in ("S", "Decor") and right in ("S", "Decor"):
                    for l, r in [
                        (" Damage", " Damage"),
                        (" Damage", ""),
                        ("", " Damage"),
                    ]:
                        pattern(
                            left + l + " " + axis + " " + right + r, split(axis, [i, j])
                        )
                pattern(left + " " + axis + " " + right, split(axis, [i, j]))
    for axis in ["hj", "vj"]:
        pattern(f"BS S {axis} S ES", split(axis, [3, 3]))
    pattern("BS BS S ES ES", [full])
    pattern("BS S ES", [full])
    defs.append("@All = [" + " ".join(plain + [k + ".red" for k in plain]) + "];")
    post = []
    for i, d in enumerate(DAMAGE, 1):
        name = "mask" + str(i)
        glyphs[name] = damage(i, 600, 600)
        widths[name] = 0
        positions.append(f"pos {name} <-600 0 0 0>;")
        defs.append(f"lookup Paint{i} {{ sub ctrl{d} by {name}; }} Paint{i};")
        post.append(f"sub @All ctrl{d}' lookup Paint{i};")
    post += ["sub @All ctrl" + c + "' lookup Hide;" for c in COMP]
    post += [
        "sub mask" + str(i) + " ctrl" + c + "' lookup Hide;"
        for i in range(1, 16)
        for c in COMP
    ]
    fea = "\n".join(
        defs
        + ["feature rlig {", "lookup Recipes {"]
        + pre
        + ["lookup Blocks {"]
        + rules
        + ["} Blocks;", "lookup Postfix {"]
        + post
        + ["} Postfix;", "} rlig;", "feature mark {"]
        + positions
        + ["} mark;", "table GDEF { GlyphClassDef @S, , , ; } GDEF;"]
    )
    save(
        out,
        glyphs,
        widths,
        cmap,
        data.get("family", "Maya OpenType Test"),
        fea,
        data.get("credit"),
    )
