# Maya Witten Pilot

[Open the self-contained proof](build/witten/proof.html) · [TrueType font](build/witten/MayaWittenPilot.ttf) · [Joined specimens](build/witten/joins.png) · [Shape data](build/witten/shapes.json) · [Ink comparisons](build/witten/scores.json)

Tommy Witten drew the SVGs. The project owner confirmed artwork permission for this work. The font credits the artist in name records 9 and 10. The experimental R4 character assignments remain subject to review. No external publication or system font installation is necessary. Proofs contain original drawings and the font. They stay local under ignored build/witten.

## Try it

Open proof.html in a browser. Choose a preset, or clear the line, press **ka**, **hj**, **ku** and compare against the first joined specimen. Copy Unicode preserves the actual scalars. Recipients need a compatible font. The fixed PNGs show hb-view results even on a browser with different script itemization. The example strings test typography, with no implied translation.

From MayaWriting, use the project virtual environment and hb-shape and hb-view on PATH. Initial setup and verification on Apple Silicon used Python 3.14.7.

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-art.txt
python -m pip install --no-deps ../MayaOpenType
./test_witten.sh
```

The current checkout already has the dependencies. To rebuild the font only, or provide a different read-only directory containing the same SVGs, use the following commands.

```sh
source .venv/bin/activate
python witten.py witten artwork/witten
hb-shape build/witten/MayaWittenPilot.ttf -u 15532,156F1,15532,156F1,15559 -O json
python -m mot reference --tokens '15504 hj 15559' --metadata build/witten/witten.json --svg build/witten/ref.svg
```

The script also accepts an artwork directory as its first argument. Use an absolute path when calling it from another directory. It reads the earlier raster inventory and app infix JSON when present. No Flutter build is involved. Original v1 workflows remain available in [README](README.md).

## Sign decisions

| Reading | R4 scalar | Pallán | Thompson | Drawings |
|---|---|---|---|---:|
| na | U+15501 | A2 | T23 | 4 |
| ka | U+15504 | A5 | T25 | 2 |
| i | U+15550 | E25 | T679 | 6 |
| ku | U+15559 | F6 | T528 | 6 |
| chi | U+15595 | H3 | T671 | 6 |
| mu | U+15532 | D13 | T19 | 6 |

[Manifest](spec/witten.json) records source hashes, catalog evidence, reading and R4 page. The two square ka drawings have a head motif different from the upright comb in R4. They are excluded. The 3×6 comb serves as the default and 1.5×3 serves smaller slots. Confirm the square form's identity independently before assigning it. The original crosswalk and its historical review flags remain intact.

The six numeral files 0 through 5 supply a zero form, dot rows and bar. For 6 through 19 the source builder stacks whole bars below the remainder dots at 18 SVG-unit intervals. Each numeral has its existing scalar U+1D2E0 through U+1D2F3. Constructed values are typographic choices, not additional source drawings.

## Pipeline

1. The importer checks 36 SHA-256 hashes before writing output. It handles this reviewed Illustrator subset only. It resolves grouped CSS, expands round strokes in enlarged coordinates, combines dark fills and strokes, subtracts white paint in order and normalizes contour winding with Skia PathOps. It flips y once and converts cubics to TrueType quadratics with 0.45 source-unit tolerance before integer rounding.
2. The v2 metadata file pairs a source TTF with sign records. Each has a variants map from nominal cell size to a simple source glyph. The default glyph must match the standalone selection. A drawings map stores source quadratic paths and bounds for reference SVGs. Witten numerals share a 900-unit design frame for consistent dots and bars. The original synthetic polygon model remains v1.
3. Selection precedes D4 transforms. Quarter turns swap the requested axes. Matching minimizes squared log aspect error plus one quarter squared log area error. Syllabic signs enable `fill_cell` to fit their TrueType control bounds independently along both axes with a 2% inset on each side. Numerals retain uniform scaling within their shared frame. Full, half, quarter, 1.5×3 and 3×1.5 forms are tested through real contexts. Two additional grouped five-sign layouts exercise the smallest drawings. The reference and compiler share size and fit helpers. Independent comparison uses directly rendered originals.
4. DFLT rlig and mark retain the original advance model. The first sign advances 600 units. Further signs receive positioning offsets and zero advances. Color has a monochrome outline and a red COLR layer. The complete v1 grammar is still bounded. Unhandled controls can appear as triangles and absent signs as missing glyphs.

## Evidence and limitations

* 12 tests passed with the artwork present, including the eight original tests. Both source and final font passed OpenType Sanitizer. The installed wheel rebuilt an identical 1,873,256-byte pilot with 4,297 glyphs. The v1 synthetic demo remained byte-identical. The output font contains generated role and transform variants, not thousands of distinct characters.
* The 38 proof strings matched default and forced LTR stock OpenType shaping. HarfBuzz 12.3.2 and the unmodified local 15.2.0 build yielded identical JSON. Table 20's first column (mu vj mu vj ku) has origins at y=400, 200, 0 and total advance 600. The other column still needs U+156CD. Table 21's reflected mu is included. See [modifiers](build/witten/detail.png).
* Every included SVG was rendered independently with resvg and compared against its corresponding hb-view output at 2,000 px/em in an actual shaping context. Ink intersection over union averaged 95.87%, minimum 89.41% for mu_6x6, all over the 85% regression floor. Cropping and normalizing both masks to 320×320 isolates silhouettes. This metric cannot verify placement, aspect, reading or sign identity. Edge differences remain. [24](build/witten/size-24.png), [48](build/witten/size-48.png) and [120](build/witten/size-120.png) px/em specimens show fine details merging at small sizes. Use larger display sizes for now.
* Native macOS CoreText measured 600 units for each single block and 1,200 for adjacent pairs. Swift still counts individual scalars in joined blocks. A separate headless Chrome check loaded the embedded font, measured all 38 cases at the expected one-block width and exercised clear, sign input, undo and preset selection. Copy Unicode depends on local clipboard permissions. These checks do not establish general editing or browser compatibility.
* [Composition review](build/witten/composition-review.json) retains original orientation, affix and rotation hints without imposing raster conventions on Witten artwork. Naively transferring the app's proposed infix rectangles covered 13.22% ink for i, 23.46% for ku and 11.80% for chi inside the rectangles. The test uses the original normalized coordinates on a 600-unit block before any manual alignment. No evidence establishes suitable child pairs. Real IJ and LJ recipes remain empty. Next, review a specific attested host and child, mark a region on the matching Witten variant, and test placement and clearance before enabling that pair.
