"""Local-only visual comparison sheets. Keep PDF crops outside distributable fonts."""

from html import escape as esc
import base64
import json
import subprocess

PILOT = {
    "15501": (
        "na_6x3.svg",
        "The inner arch and row of three lobes match. Compare the horizontal and square reductions.",
    ),
    "15504": (
        "ka_3x6.svg",
        "The upright comb matches A5. The raster form is horizontal. Check intrinsic orientation.",
    ),
    "15550": (
        "i_6x6.svg",
        "Look for the central ladder with a horizontal divider. Compare all i forms.",
    ),
    "15559": (
        "ku_6x6.svg",
        "Upper cluster and left inset are visible. Check the convention for mirroring.",
    ),
    "15595": (
        "chi_6x6.svg",
        "Compare the top cleft, round lower element and side strokes. Multiple readings share T671.",
    ),
    "15532": (
        "mu_6x6.svg",
        "Similar curl, different proportions. Test as a compressed form.",
    ),
}
HOLD = {
    "15642": "The Witten a drawing differs considerably from N18. Same reading is insufficient.",
    "15500": "Compare A1 with nearby A4 and the internal details of the Witten u form.",
    "156BD": "Check the rotated orientation. T2 here is a Pallán ID, Thompson T24.",
    "1565E": "The Witten drawing appears to face the other way. Check orientation before encoding.",
    "155A8": "The same Thompson ID is associated with ke and k’o in the app.",
    "15527": "R4 p. 20 explicitly cites D1 for the day Ajaw. Review individual calendar forms.",
}


def render(app, pdf, out, rows, records, families, by_sound):
    thumbs = out / "references"
    thumbs.mkdir(exist_ok=True)

    def picture(path, label):
        mime = "svg+xml" if path.suffix == ".svg" else "png"
        url = (
            "data:image/"
            + mime
            + ";base64,"
            + base64.b64encode(path.read_bytes()).decode()
        )
        return f'<figure><button aria-label="Enlarge {esc(label)}"><img src="{url}" alt="{esc(label)}" loading="lazy"></button><figcaption>{esc(label)}</figcaption></figure>'

    def group(label, contents):
        return (
            f'<div><h3>{label}</h3><div class="gallery">{contents or "—"}</div></div>'
        )

    pilot = []
    for cp, (filename, note) in PILOT.items():
        reading = next(
            t for t, variants in families.items() if filename in variants.values()
        )
        evidence = [
            x["name"]
            for x, s, c in by_sound[reading]
            if c == [cp] and s == "single-cell"
        ]
        assert evidence
        pilot.append(
            dict(
                cp=int(cp, 16),
                scalar="U+" + cp,
                pallan=rows[cp]["pallan"],
                page=rows[cp]["page"],
                thompson=rows[cp]["thompson"],
                reading=reading,
                raster=evidence,
                compared=filename,
                other_sizes_to_check=[
                    f for f in families[reading].values() if f != filename
                ],
                note=note,
                identity_approved=False,
                rights_verified=False,
            )
        )
    (out / "pilot.json").write_text(
        json.dumps(dict(profile="L2/26-145R4", review_only=pilot), indent=2)
    )
    cards = []
    codes = sorted(
        {
            cp
            for _, s, c in records
            if s != "calendar-sequence"
            for cp in c
            if cp in rows
        },
        key=lambda k: (k not in PILOT, k),
    )
    for code in codes:
        r = rows[code]
        page = str(r["page"])
        target = thumbs / code
        subprocess.run(
            [
                "pdftoppm",
                "-r",
                "180",
                "-x",
                "300",
                "-y",
                str(round((r["y"] - 2) * 2.5)),
                "-W",
                "320",
                "-H",
                "143",
                "-f",
                page,
                "-l",
                page,
                "-singlefile",
                "-png",
                str(pdf),
                str(target),
            ],
            check=True,
        )
        matches = [
            (x, s) for x, s, c in records if code in c and s != "calendar-sequence"
        ]
        readings = sorted(
            {t for x, s in matches for t in x["phonetic"] if t in families}
        )
        raster = "".join(
            picture(
                app / x["filename"],
                x["name"]
                + " · "
                + ", ".join(
                    x["phonetic"] + x["logographic"] or [x.get("calendar", "")]
                ),
            )
            for x, s in matches
        )
        fav, note = PILOT.get(code, ("", HOLD.get(code, "")))
        vectors = ""
        for t in readings:
            files = sorted(
                families[t].values(), key=lambda f: (f != fav, "6x6" not in f, f)
            )
            vectors += group(
                "Witten · " + esc(t),
                "".join(
                    picture(app / "assets/images/glyphs/Witten" / f, f) for f in files
                ),
            )
        kind = (
            "pilot"
            if fav
            else ("simple" if all(s == "single-cell" for _, s in matches) else "review")
        )
        tag = (
            "Pilot candidate"
            if fav
            else ("Single cell" if kind == "simple" else "Check source")
        )
        ref = picture(target.with_suffix(".png"), "Chart and manuscript")
        cards.append(f"""<article data-kind="{kind}" data-vector="{int(bool(readings))}" id="u{code}">
        <header><strong>U+{code}</strong> · Pallán {r["pallan"]} · {esc(r["thompson"])}
        <a href="https://www.unicode.org/L2/L2026/26145r4-codical-maya.pdf#page={page}">R4 p. {page}</a><b>{tag}</b></header>
        <p>{esc(note)}</p><section>{group("R4 · Appendix B", ref)}{group("Raster evidence", raster)}<div>{vectors}</div></section></article>""")
    html = """<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Maya sign comparisons · R4</title><style>
    *{box-sizing:border-box}body{margin:0 auto;padding:28px 4%;max-width:1440px;background:#f6f5ef;color:#172f33;font:16px/1.45 system-ui}
    h1{font:38px Georgia;margin:8px 0}p{max-width:900px;margin:8px 0}section{display:grid;gap:18px;grid-template-columns:1fr 1.2fr 1.4fr}
    nav{display:flex;flex-wrap:wrap;gap:12px;position:sticky;top:0;background:#f6f5ef;padding:16px 0;align-items:center}
    input,select{font:inherit;padding:8px 12px;border:1px solid #a3afaa;border-radius:6px;background:white}
    article{padding:18px 22px;background:white;margin-bottom:18px;border-radius:12px;border:1px solid #dadbd3;scroll-margin:90px}
    strong{font:600 22px monospace}a{color:#006a66}header a{margin-left:14px}b{float:right;color:#96511c;font-size:14px}
    .gallery{display:flex;flex-wrap:wrap;gap:12px}figure{margin:0;width:96px}button{cursor:zoom-in;border:0;padding:0;width:100%;background:white}dialog{border:1px solid #aaa;border-radius:12px;width:min(620px,90vw)}dialog img{height:50vh}dialog button{cursor:zoom-out}img{height:80px;width:100%;object-fit:contain}
    section>div:first-child figure{width:100%;max-width:280px}section>div:first-child img{height:120px}
    figcaption{font-size:12px;overflow-wrap:anywhere;color:#385457}h3{font-size:13px;letter-spacing:.04em;text-transform:uppercase;color:#44706e}
    @media(max-width:800px){section{grid-template-columns:1fr}b{float:none;display:block}nav{position:static}}
    </style><h1>Maya sign comparisons</h1>
    <p>R4 codical signs alongside the app’s raster records and Witten drawings. These are candidates for review. A shared reading alone cannot establish sign identity. Check scale, orientation, internal features and provenance. Click any image to enlarge.</p>
    <p>Local review only · <a href="raster.csv">Raster inventory</a> · <a href="vector.csv">Vector leads</a> · <a href="r4.csv">Concordance</a></p>
    <nav><input id="query" type="search" placeholder="Find a sign, ID or filename" aria-label="Search">
    <select id="scope" aria-label="Filter"><option value="all">All candidates</option><option value="pilot">Six pilot signs</option><option value="svg">With SVG drawings</option><option value="review">Check source</option></select><span id="count"></span></nav>"""
    html += (
        "".join(cards)
        + """<dialog><button title="Click to close"><img alt="Enlarged drawing"><span></span></button></dialog><script>
    const dialog=document.querySelector('dialog')
    document.querySelectorAll('figure button').forEach(b=>b.onclick=()=>{const im=b.querySelector('img');dialog.querySelector('img').src=im.src;dialog.querySelector('span').textContent=im.alt;dialog.showModal()})
    dialog.onclick=()=>dialog.close()
    const q=document.querySelector('#query'), scope=document.querySelector('#scope')
    function filter(){let count=0;for(const card of document.querySelectorAll('article')){
    const mode=scope.value,match=mode==='all'||mode===card.dataset.kind||(mode==='svg'&&card.dataset.vector==='1')
    card.hidden=!match||!card.textContent.toLowerCase().includes(q.value.trim().toLowerCase())
    if(!card.hidden)count++} document.querySelector('#count').textContent=count+' signs'}
    q.oninput=scope.onchange=filter;filter()</script></html>"""
    )
    (out / "review.html").write_text(html, encoding="utf-8")
