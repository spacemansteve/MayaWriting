"""Measure rendered artwork and generate a portable local browser proof."""

import base64
import io
import json
import statistics
import subprocess
import sys
from pathlib import Path

import ots
import resvg_py
from fontTools.ttLib import TTFont
from PIL import Image, ImageChops, ImageOps

from witten import SPEC
from mot import CP, PROFILE, layout, svg

out = Path("build/witten")
font = out / "MayaWittenPilot.ttf"
manifest = json.loads((SPEC / "witten.json").read_text())
codes = {
    **CP,
    **{s["reading"]: s["cp"] for s in manifest["signs"]},
    **{str(n): PROFILE["ranges"][2][0] + n for n in range(20)},
}
examples = {
    "signs": ["na", "ka", "i", "ku", "chi", "mu"],
    "joins": [
        "ka hj ku",
        "na vj chi",
        "i vj ku hj mu vj chi",
        "mu vj mu vj ku",
        "BS chi hj i ES vj na",
        "19 vj i",
    ],
    "detail": [
        "BS chi hj ka hj i hj ku ES vj na",
        "na vj ku vj i vj chi hj ka",
        "mu mr180",
        "ku r90 d1",
        "chi mr90 cm",
        "4 r90 hj i",
    ],
    "numerals": [str(n) for n in range(20)],
}


def scalars(seq):
    return "".join(chr(codes[t]) for t in seq.split())


def hexes(text):
    return ",".join(f"{ord(x):X}" for x in text)


def render(text, size):
    result = subprocess.check_output(
        [
            "hb-view",
            font,
            "-u",
            hexes(text),
            "--margin=0",
            f"--font-size={size}",
            "-O",
            "png",
        ],
        timeout=20,
    )
    return Image.open(io.BytesIO(result)).convert("RGB")


def mask(im):
    binary = ImageOps.invert(im.convert("L")).point(lambda x: 255 if x > 128 else 0)
    return binary.crop(binary.getbbox()).resize((320, 320), Image.Resampling.NEAREST)


def png(img):
    b = io.BytesIO()
    img.save(b, "PNG")
    return "data:image/png;base64," + base64.b64encode(b.getvalue()).decode()


def compare(art, f, data):
    n, size = f[:-4].split("_")
    seq, w, h = {
        "6x6": (n, 600, 600),
        "3x3": (n + " vj i hj mu", 300, 300),
        "3x6": (n + " hj mu", 300, 600),
        "6x3": (n + " vj ku", 600, 300),
        "1.5x3": ("BS " + n + " hj i hj ku hj chi ES vj na", 150, 300),
        "3x1.5": (n + " vj ku vj i vj chi hj ka", 300, 150),
        "6x2": (n, 600, 600),
    }[size]
    text = scalars(seq)
    item = layout(text, data)[0]
    want = "num" + n + "_6x6" if n.isdigit() else f[:-4].replace(".", "p")
    assert item["variant"] == want
    img = render(text, 2000)
    assert img.size == (1200, 2000)
    im = img.crop((0, 400, w * 2, 400 + h * 2))
    original = Image.open(
        io.BytesIO(
            resvg_py.svg_to_bytes(svg_path=str(art / f), width=650, background="white")
        )
    ).convert("RGB")
    a, b = mask(original), mask(im)
    iou = (
        ImageChops.darker(a, b).histogram()[255]
        / ImageChops.lighter(a, b).histogram()[255]
    )
    assert iou > 0.85, (f, iou)
    for image in (original, im):
        image.thumbnail((180, 150))
    return (
        iou,
        f'<figure><div><img src="{png(original)}"><img src="{png(im)}"></div><figcaption>{f} · {iou:.1%}</figcaption></figure>',
    )


def run(art):
    data = json.loads((out / "witten.json").read_text())
    tt = TTFont(font, checkChecksums=2)
    tt.ensureDecompiled()
    for path in (font, out / "source.ttf"):
        ots.sanitize(str(path), check=True)
    scores = {}
    cards = []
    for f in manifest["sha256"]:
        scores[f], card = compare(art, f, data)
        cards.append(card)
    records = {}
    rows = []
    for label, seqs in examples.items():
        text = " ".join(map(scalars, seqs))
        for seq in seqs:
            s = scalars(seq)
            args = ["hb-shape", font, "-u", hexes(s), "-O", "json"]
            normal = json.loads(subprocess.check_output(args))
            forced = json.loads(
                subprocess.check_output(
                    args + ["--script=Zzzz", "--direction=ltr", "--shapers=ot"]
                )
            )
            assert normal == forced and sum(g["ax"] for g in normal) == 600
            assert not any(g["g"].startswith((".notdef", "ctrl")) for g in normal)
            records[seq] = {
                "scalars": hexes(s),
                "shaping": normal,
                "reference": layout(s, data),
            }
        size = 96 if label == "numerals" else 196
        proof = render(text, size)
        cropped = proof.crop((0, round(0.15 * size), proof.width, round(0.85 * size)))
        padded = ImageOps.expand(cropped, 18, "white")
        padded.save(out / (label + ".png"))
        (out / (label + ".svg")).write_text(svg(text.replace(" ", ""), data))
        rows.append(
            f'<h3>{label.title()}</h3><img class="line" src="{png(padded)}"><p>'
            + " &nbsp; · &nbsp; ".join(seqs)
            + "</p>"
        )
    for px in (24, 48, 120):
        sample = render(" ".join(map(scalars, examples["joins"])), px)
        sample.save(out / f"size-{px}.png")
        rows.append(
            f'<div><small>{px} px/em</small> <img class="size" src="{png(sample)}"></div>'
        )
    (out / "shapes.json").write_text(json.dumps(records, indent=2))
    stats = dict(
        shaper=subprocess.check_output(["hb-shape", "--version"], text=True).strip(),
        glyphs=len(tt.getGlyphOrder()),
        bytes=font.stat().st_size,
        examples=len(records),
        mean=statistics.mean(scores.values()),
        minimum=min(scores.values()),
    )
    print(stats)
    (out / "scores.json").write_text(json.dumps(dict(stats, overlap=scores), indent=2))
    html = Path("witten.html").read_text()
    for k, v in dict(
        FONT=base64.b64encode(font.read_bytes()).decode(),
        CARDS="".join(cards),
        ROWS="".join(rows),
        CODES=json.dumps(codes),
        PRESETS=json.dumps(examples["joins"] + examples["detail"]),
    ).items():
        html = html.replace("@@" + k + "@@", v)
    (out / "proof.html").write_text(html)


if __name__ == "__main__":
    run(Path(sys.argv[1]))
