"""Experimental Maya block parser and geometry. Coordinates are y-up."""

import json
import math
import re
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SPEC = Path(__file__).parent / "spec"
if not SPEC.is_dir():
    SPEC = ROOT / "spec"
PROFILE = json.loads((SPEC / "control-profile.json").read_text())
CP = {k: v["cp"] for k, v in PROFILE["controls"].items()}
TOKEN = {v: k for k, v in CP.items()}
TRANS = ["r90", "r180", "r270", "mh", "mr90", "mr180", "mr270"]
JOIN = ["hj", "vj", "ij", "lj"]
COMP = ["C1", "C2", "C3"]
DAMAGE = [f"d{i}" for i in range(1, 16)]


def sign(cp):
    return any(a <= cp <= b for a, b in PROFILE["ranges"])


@dataclass(frozen=True)
class Node:
    op: str
    start: int
    end: int
    kids: tuple = ()
    mods: tuple = ()

    def tree(self):
        if not self.kids:
            return self.op
        return self.op + "(" + ",".join(k.tree() for k in self.kids) + ")"


class Invalid(ValueError):
    pass


def study_code(cp):
    return 0xE000 <= cp <= 0xE0FF


def parse_for_font(text, data):
    extra = (
        {s["cp"] for s in data["signs"] if study_code(s["cp"])}
        if data.get("study") is True
        else set()
    )
    return parse(text, study=extra)


def parse(text, depth=2, *, study=frozenset()):
    if len(text) > 4096 or not 0 <= depth <= 16:
        raise Invalid("resource limit")
    tokens = [
        TOKEN.get(
            ord(c),
            f"{ord(c):X}"
            if sign(ord(c)) or (study_code(ord(c)) and ord(c) in study)
            else "?",
        )
        for c in text
    ] + ["$"]
    i = 0

    def expr(level, nesting):
        nonlocal i
        start = i
        if level < 4:
            children = [expr(level + 1, nesting)]
            while tokens[i] == JOIN[level]:
                if level >= 2 and len(children) > 1:
                    raise Invalid(f"{i}: repeated IJ/LJ needs explicit grouping")
                i += 1
                children.append(expr(level + 1, nesting))
            if len(children) == 1:
                return children[0]
            return Node("HVIL"[level], start, i, tuple(children))
        mods = []
        op = tokens[i]
        if op == "BS":
            if nesting >= depth:
                raise Invalid(f"{i}: segment depth")
            i += 1
            kids = (expr(0, nesting + 1),)
            if tokens[i] != "ES":
                raise Invalid(f"{i}: expected ES")
            i += 1
            op = "G"
        elif op not in CP and op not in ("?", "$"):
            kids = ()
            i += 1
            for choices in (TRANS, ["cm"], DAMAGE):
                if tokens[i] in choices:
                    mods.append(tokens[i])
                    i += 1
        else:
            raise Invalid(f"{i}: expected sign or BS, got {op}")
        if tokens[i] in COMP:
            mods.append(tokens[i])
            i += 1
        return Node(op, start, i, kids, tuple(mods))

    blocks = []
    while i < len(text):
        blocks.append(expr(0, 0))
    return blocks


def orient(x, y, t):
    if t.startswith("m"):
        x = 1 - x
    for _ in range({"r90": 1, "r180": 2, "r270": 3}.get(t.removeprefix("m"), 0)):
        x, y = y, 1 - x
    return x, y


def transform(n):
    return next((m for m in n.mods if m in TRANS), "")


def subbox(box, region):
    x, y, w, h = box
    a, b, c, d = region
    return x + w * a, y + h * b, w * c, h * d


def variant(s, t, w, h):
    """Match a hand-drawn form in pre-transform coordinates."""
    if t.endswith(("90", "270")):
        w, h = h, w

    def penalty(key):
        a, b = map(float, key.split("x"))
        u, v = math.log2(100 * a / w), math.log2(100 * b / h)
        return (u - v) ** 2 + 0.25 * (u + v) ** 2, key

    return s["variants"][min(s["variants"], key=penalty)]


def art_matrix(s, t, w, h, bounds):
    # Center ink with a 2% inset on each edge. Numerals share a design
    # frame, so a single dot never grows to the size of a whole block.
    left, bottom, right, top = bounds
    if s.get("frame"):
        left, bottom, right, top = s["frame"]
    sx, sy = right - left, top - bottom
    if t.endswith(("90", "270")):
        sx, sy = sy, sx
    # Scale in output coordinates so quarter turns fill the correct axes.
    scale_x, scale_y = 0.96 * w / sx, 0.96 * h / sy
    if not s.get("fill_cell") and (t or [round(w), round(h)] not in s.get("fill_boxes", [])):
        scale_x = scale_y = min(scale_x, scale_y)
    x, y = orient(0, 0, t)
    a, b = orient(1, 0, t)
    c, d = orient(0, 1, t)
    a, c = (a - x) * scale_x, (c - x) * scale_x
    b, d = (b - y) * scale_y, (d - y) * scale_y
    cx, cy = (left + right) / 2, (bottom + top) / 2
    return (a, b, c, d, w / 2 - a * cx - c * cy, h / 2 - b * cx - d * cy)


def layout(text, data):
    bycp = {s["cp"]: s for s in data["signs"]}

    def info(n):
        if n.op == "G":
            return info(n.kids[0])
        if n.op == "L":
            key = "/".join(info(k)["id"] for k in n.kids)
            if key not in data["ligatures"] or any(k.mods for k in n.kids):
                raise Invalid(f"{n.start}: unsupported ligature {key}")
            return data["ligatures"][key]
        if n.kids or int(n.op, 16) not in bycp:
            raise Invalid(f"{n.start}: no sign recipe")
        return bycp[int(n.op, 16)]

    def weight(n, axis):
        if n.mods and n.mods[-1] in COMP:
            return int(n.mods[-1][1])
        if n.kids:
            return 3
        return info(n)["weights"][axis ^ (transform(n).endswith(("90", "270")))]

    def place(n, box):
        if n.op == "G":
            yield from place(n.kids[0], box)
        elif n.op in ("H", "V"):
            if n.op == "H" and len(n.kids) == 2 and n.kids[1].op == "V":
                cells = (n.kids[0], *n.kids[1].kids)
                if len(cells) == 3 and all(not c.kids and not c.mods for c in cells):
                    key = "/".join(info(c)["id"] for c in cells)
                    recipe = data.get("quadrats", {}).get(key)
                    if recipe:
                        for cell, rect in zip(cells, recipe, strict=True):
                            yield from place(cell, subbox(box, [v / 600 for v in rect]))
                        return
            vertical = n.op == "V"
            weights = [weight(k, vertical) for k in n.kids]
            total = sum(weights)
            offset = 0
            for k, w in zip(n.kids, weights):
                r = (
                    (0, 1 - (offset + w) / total, 1, w / total)
                    if vertical
                    else (offset / total, 0, w / total, 1)
                )
                yield from place(k, subbox(box, r))
                offset += w
        elif n.op == "I":
            host, child = n.kids
            key = info(host)["id"] + "/" + info(child)["id"]
            if key not in data["insertions"] or host.kids:
                raise Invalid(f"{n.start}: unsupported insertion {key}")
            x, y, w, h = data["insertions"][key]
            a, b = orient(x, y, transform(host))
            c, d = orient(x + w, y + h, transform(host))
            yield from place(host, box)
            yield from place(
                child, subbox(box, (min(a, c), min(b, d), abs(c - a), abs(d - b)))
            )
        else:
            s = info(n)
            t = transform(n)
            x, y, w, h = box

            def point(p):
                a, b = orient(*p, t)
                return x + a * w, y + b * h

            extra = {}
            if "variants" in s:
                name = variant(s, t, w, h)
                drawing = data["drawings"][name]
                a, b, c, d, e, f = art_matrix(s, t, w, h, drawing["bounds"])
                extra = dict(variant=name, matrix=[a, b, c, d, e + x, f + y])
            yield dict(
                **extra,
                id=s["id"],
                box=box,
                span=(n.start, n.end),
                transform=t,
                anchor=point(s["anchor"]),
                color="cm" in n.mods,
                natural=s["size"][::-1] if t.endswith(("90", "270")) else s["size"],
                damage=next((int(m[1:]) for m in n.mods if m in DAMAGE), 0),
                polygons=[[point(p) for p in path] for path in s.get("paths", [])],
            )

    return [
        p
        for i, n in enumerate(parse_for_font(text, data))
        for p in place(n, (600 * i, 0, 600, 600))
    ]


def svg(text, data):
    parts = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {max(1, len(parse_for_font(text, data))) * 600} 600"><g transform="translate(0 600) scale(1 -1)">'
    ]
    for item in layout(text, data):
        color = "#b03020" if item["color"] else "#163349"
        if "variant" in item:
            path = data["drawings"][item["variant"]]["path"]
            if not re.fullmatch(r"[MmLlHhVvQqTtZz0-9., +eE-]+", path):
                raise Invalid("Expected quadratic outline")
            matrix = " ".join(map(str, item["matrix"]))
            parts.append(
                f'<path transform="matrix({matrix})" fill="{color}" d="{path}"/>'
            )
        for poly in item["polygons"]:
            points = " ".join(f"{x:g},{y:g}" for x, y in poly)
            parts.append(f'<polygon points="{points}" fill="{color}"/>')
        for bit in range(4):
            if item["damage"] & (1 << bit):
                x, y, w, h = subbox(
                    item["box"], (bit // 2 * 0.5, (1 - bit % 2) * 0.5, 0.5, 0.5)
                )
                parts.append(
                    f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="#777" opacity=".6"/>'
                )
    return "".join(parts) + "</g></svg>"
