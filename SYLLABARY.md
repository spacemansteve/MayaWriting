# Witten syllabary

[Open the offline composer](build/syllabary/Study.html) · [Full inventory](build/syllabary/inventory.png) · [Nine reviewed signs](build/syllabary/reviewed.png) · [Character index](build/syllabary/index.csv)

The default **balama** example uses `ba hj la vj ma`. Like Ancient Maya App quadrat 301, it places ba on the left with la over ma on the right. The Study font and reference engine use a specific recipe for this unmodified triple. It divides the columns 171:429 (2:5 rounded to font units) and the rows 200:400. All syllabic signs use the closest drawing and scale its width and height independently to fill the cell with a 2% inset on each edge. Numerals retain their proportions. [HarfBuzz preview](build/syllabary/balama.png)

Choose a vowel to see it first, followed by syllables in the app’s onset order. Numbers shows 0–19. Search and filters work across all pages with up to 20 results per page. Choosing a vowel or Numbers clears both filters.

Choose a preset or select signs and join controls. Open Sign details and alternate sizes under the Sign palette and try the available size buttons to see how the artwork changes in context. The page embeds the Study font and works without installation. The colored labels under the block distinguish operators from readings. Hover over a label or button for its function, position and code point. Place joins between signs. Start and End bracket a group. After a sign, use at most one rotation or mirror operation, then optional red, damage and compression in order. Weight changes the relative share of a joined block. The shaded areas on each damage button show which quadrants receive hatching. Unsupported sequences may leave triangles. Copy text preserves the original code points.

![HarfBuzz blocks](build/syllabary/blocks.png)

## Independent weights

Try **Narrow left · stacked bu**. Enter `bu`, Weight 1, horizontal join, Start (, `bu`, vertical join, `bu`, End ). The first sign gets 1.5 × 6 and the other two each get 4.5 × 3. Vertical joins bind first, so `bu C1 hj bu vj bu` also works.

Either side of a two-part join can carry a weight. An omitted weight counts as 3. Append Weight 2 **after End )** for a 1 to 2 split, giving widths 2 and 4. Placing it before End ) changes the bottom sign’s height instead. Try **Both rows · weights 2 and 1** for two weighted groups joined vertically.

## Layout inspector

Open **Layout inspector · 6 × 6 grid** beneath the composition. Try **Three above one · grouped**, **Three columns · no group** and **Compress the top · weight 1**. Each numbered rectangle corresponds to a row with width, height, lower-left origin and source artwork. The hierarchy follows Maya join precedence. The quadrat picker selects a block in a longer line. The diagram uses the compiled placement rules, so it describes the intended layout independently of the browser’s rendering.

An outlined box previews the next sign. A dashed border indicates an open group. Only the embedded preview maps the guide code U+E100. Copy text excludes that guide and temporary closing brackets. The inspector explains unsupported combinations and syntax errors. For supported patterns and limitations, see [Assembly](assembly/README.md).

## Choose an edition

* [Study](build/syllabary/study/MayaWittenStudy.ttf) covers all 89 Witten syllabic readings. Separate square forms of ka, je and ji bring the total to 92 sign entries. Of these, 77 use local private codes. Keep the font and [manifest](spec/syllabary.json) with any saved text. Those codes have no meaning outside this project.
* [R4](build/syllabary/r4/MayaWittenR4.ttf) includes the six [pilot](WITTEN.md) matches and nine additional reviewed matches. All 15 assignments are provisional. This edition excludes private codes. Neither edition covers the entire proposed script.
* [Experimental](build/assembly/Assembly.html) shares the compiler and has its own font family and output folder. Run `python assembly/build.py` after building Study.
* All three include Maya numerals 0–19. There are 437 syllabic drawings and six numeral sources (0–5). Higher numbers use dot and bar assemblies. Six placeholders are excluded. The SVGs are Tommy Witten’s work, used with permission. The app directory is read only throughout the build. Generated files stay local under build/syllabary.

The [index](build/syllabary/index.csv) gives the drawing filenames, status, chart pages, Thompson numbers where available and notes. The project owner visually approved the nine drawings below on 16 December 2026. For the proposal chart see [Codical Maya R4, Appendix B](https://www.unicode.org/L2/L2026/26145r4-codical-maya.pdf#page=74).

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

Both horizontal ji forms were accepted. The small horizontal drawing and chart show three U-shaped elements, while the larger drawing shows five. Reading alone cannot establish character identity. Keep unresolved drawings private and retain the manifest IDs when revising assignments. The app’s raster collection is outside this vector build.

## Reproduce

Use Python 3.14, HarfBuzz command-line tools (hb-view and hb-shape) on PATH and the sibling MayaOpenType checkout. Run from MayaWriting.

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-art.txt
python -m pip install --no-deps ../MayaOpenType
./test_syllabary.sh
```

Pass a different Witten directory as the script’s first argument if needed. The manifest pins each included SVG by SHA-256. To rebuild only the fonts and use the independent layout engine with private codes, run

```sh
python witten.py syllabary artwork/witten
python -m mot reference --tokens 'E001 hj 15559' --metadata build/syllabary/study/witten.json --svg build/syllabary/example.svg
```

## Verification

The Study and R4 checks validate the generated templates and the frozen [original Assembly cases](tests/assembly_patterns.txt) against the independent reference layout. The original role compiler remains available by omitting the compiler field in the generated metadata. The six-sign pilot still uses it.

| Edition | Glyphs | Ordered joins | Orientation cases | Drawings | Mean / minimum ink overlap |
| --- | ---: | ---: | ---: | ---: | ---: |
| Study | 11,233 | 25,088 | 896 | 443 | 97.78% / 94.35% |
| R4 | 3,577 | 2,450 | 280 | 76 | 97.76% / 95.84% |

HarfBuzz checks both join directions for every ordered pair, including numerals, checking sign identities and total advance. The visual check renders each source in a selected context with hb-view and compares normalized ink masks with the SVG. See each edition’s checks.json for individual scores. This measures drawing fidelity. Sign identification still needs human review and the [layout limits](../MayaOpenType/REPORT.md) still apply.

On macOS with Swift, the script also records four CoreText samples in native.txt. All four advanced 600 units. A separate Chrome run checked 672 joined widths, 443 form buttons, palette entries, private warnings, vowel order, numerals, operator labels, filtering and search. To repeat the browser check, run `python browser_syllabary.py` after the build and open build/syllabary/ui.html in Chrome. The page reports count 0, widths 672, forced 443 and loaded true on success.
