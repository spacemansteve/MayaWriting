"""Outline conversion for the supported Illustrator SVG subset."""
import re
import xml.etree.ElementTree as ET
import pathops as sk
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.svgLib.path import SVGPath

def painted_path(raw):
    """Resolve paint order in SVG coordinates. White cuts holes in previous ink."""
    root = ET.fromstring(raw)
    styles = {}
    for selectors, body in re.findall(
        r"([^{}]+)\{([^{}]+)\}", root.find(".//{*}style").text
    ):
        declarations = dict(
            tuple(y.strip() for y in x.split(":")) for x in body.split(";") if x.strip()
        )
        for selector in selectors.split(","):
            styles.setdefault(selector.strip().removeprefix("."), {}).update(
                declarations
            )
    # Stroke in enlarged coordinates to reduce absolute curve approximation error.
    zoom = 16
    ink = sk.Path()
    for node in root.iter():
        tag = node.tag.split("}")[-1]
        if "transform" in node.attrib:
            raise ValueError("Unexpected SVG transform")
        if tag in ("svg", "style", "defs", "g"):
            continue
        if tag not in ("path", "line", "polyline", "polygon"):
            raise ValueError("Unexpected SVG element " + tag)
        css = styles[node.attrib["class"]]
        path = sk.Path()
        SVGPath.fromstring(ET.tostring(node)).draw(path.getPen())
        if not path.verbs:
            raise ValueError("Empty geometry " + tag)
        path = path.transform(zoom, 0, 0, zoom)
        fill = css["fill"]
        if fill != "none":
            op = {"#fff": sk.PathOp.DIFFERENCE, "#231f20": sk.PathOp.UNION}[fill]
            ink = sk.op(ink, path, op)
        if "stroke" in css:
            if css["stroke"] != "#231f20":
                raise ValueError("Unexpected stroke color")
            cap = {"butt": sk.LineCap.BUTT_CAP, "round": sk.LineCap.ROUND_CAP}[
                css.get("stroke-linecap", "butt")
            ]
            join = {"miter": sk.LineJoin.MITER_JOIN, "round": sk.LineJoin.ROUND_JOIN}[
                css.get("stroke-linejoin", "miter")
            ]
            path.stroke(
                zoom * float(css.get("stroke-width", "1").removesuffix("px")),
                cap,
                join,
                float(css.get("stroke-miterlimit", 4)),
            )
            path.convertConicsToQuads(0.015 * zoom)
            ink = sk.op(ink, path, sk.PathOp.UNION)
    return sk.simplify(ink).transform(1 / zoom, 0, 0, 1 / zoom)


def glyph(ink, unit=90):
    # Preserve relative dot and bar dimensions against a common nominal width.
    x, y, r, b = ink.bounds
    scale = 900 / max(unit, r - x, b - y)
    pen = TTGlyphPen(None)
    quadratic = Cu2QuPen(pen, max_err=0.45)
    ink.draw(
        TransformPen(
            quadratic,
            (scale, 0, 0, -scale, 500 - scale * (x + r) / 2, 500 + scale * (y + b) / 2),
        )
    )
    return pen.glyph()


