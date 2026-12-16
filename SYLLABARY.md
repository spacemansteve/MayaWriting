# Witten syllabary

[Open the offline composer](build/syllabary/Study.html) · [Full inventory](build/syllabary/inventory.png) · [Nine candidates](build/syllabary/candidates.png) · [Character index](build/syllabary/index.csv)

Choose a preset or select signs and join controls. Select a sign and try the available size buttons to see how the artwork changes in context. The page embeds the Study font and works without installation. Examples exercise typography and carry no implied translation.

![HarfBuzz blocks](build/syllabary/blocks.png)

## Choose an edition

* [Study](build/syllabary/study/MayaWittenStudy.ttf) covers all 89 Witten syllabic readings. Separate square forms of ka, je and ji bring the total to 92 sign entries. Of these, 77 use local private codes. Keep the font and [manifest](spec/syllabary.json) with any saved text. Those codes have no meaning outside this project.
* [R4](build/syllabary/r4/MayaWittenR4.ttf) includes the six [pilot](WITTEN.md) matches and nine additional candidates. All 15 assignments are provisional. This edition excludes private codes. Neither edition covers the entire proposed script.
* Both include Maya numerals 0–19. There are 437 syllabic drawings and six numeral sources (0–5). Higher numbers use dot and bar assemblies. Six placeholders are excluded. The SVGs are Tommy Witten’s work, used with permission. The app directory is read only throughout the build. Generated files stay local under build/syllabary.

The [index](build/syllabary/index.csv) gives the drawing filenames, status, chart pages, Thompson numbers where available and notes. Compare the following candidates with [Codical Maya R4, Appendix B](https://www.unicode.org/L2/L2026/26145r4-codical-maya.pdf#page=74) before relying on them.

| Reading | Proposed | Thompson | PDF page |
| --- | --- | --- | --- |
| bu | U+15534 | T0021 | 83 |
| je, horizontal | U+15517 | T0069 | 78 |
| ji, horizontal | U+1550C | T0136 | 76 |
| k'u | U+1562D | T0604 | 124 |
| ki | U+15697 | T0102 | 142 |
| lo | U+15537 | T0580 | 83 |
| mo | U+1562B | T0582 | 124 |
| pu | U+1554C | T0854 | 87 |
| xo | U+15529 | T0536 | 81 |

Review ji first. The small horizontal drawing and chart show three U-shaped elements, while the larger drawing shows five. Reading alone cannot establish character identity. Keep unresolved drawings private and retain the manifest IDs when revising assignments. The app’s raster collection is outside this vector build.

## Reproduce

Use Python 3.14, HarfBuzz command-line tools (hb-view and hb-shape) on PATH and the sibling AncientMayaApp checkout. Run from MayaWriting/font-tools/MayaOpenType.

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-art.txt
python -m pip install --no-deps .
./test_syllabary.sh
```

Pass a different Witten directory as the script’s first argument if needed. The manifest pins each included SVG by SHA-256. To rebuild only the fonts and use the independent layout engine with private codes, run

```sh
python -m mot syllabary ../../../AncientMayaApp/assets/images/glyphs/Witten
python -m mot reference --tokens 'E001 hj 15559' --metadata build/syllabary/study/witten.json --svg build/syllabary/example.svg
```

## Verification

15 tests passed. OpenType Sanitizer accepted both sources and outputs. The two builds reproduced byte-identical final fonts. The original pilot also rebuilt byte-for-byte.

| Edition | Glyphs | Ordered joins | Orientation cases | Drawings | Mean / minimum ink overlap |
| --- | ---: | ---: | ---: | ---: | ---: |
| Study | 18,143 | 25,088 | 896 | 443 | 97.75% / 93.16% |
| R4 | 5,746 | 2,450 | 280 | 76 | 97.75% / 95.50% |

HarfBuzz checks both join directions for every ordered pair, including numerals, checking sign identities and total advance. The visual check renders each source in a selected context with hb-view and compares normalized ink masks with the SVG. See each edition’s checks.json for individual scores. This measures drawing fidelity. Sign identification still needs human review and the [layout limits](REPORT.md) still apply.

On macOS with Swift, the script also records four CoreText samples in native.txt. All four advanced 600 units. A separate Chrome run checked 672 joined widths, 443 form buttons, palette entries, private warnings, filtering and search. To repeat the browser check, run `python browser_syllabary.py` after the build and open build/syllabary/ui.html in Chrome. The page reports count 0, widths 672, forced 443 and loaded true on success.
