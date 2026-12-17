# From Ancient Maya App glyphs to MayaOpenType

16 December 2026 · Local review · L2/26-145R4

**Start with the six Witten families below.** They have matching app readings, a Thompson link from at least one raster record, and visible features in common with the R4 chart. These are proposed identifications for review. The app's PNGs provide evidence even when we use only the SVGs as outlines.

[Compare the drawings](results/review.html) · [Six pilot records](results/pilot.json) · [Raster inventory](results/raster.csv) · [SVG families](results/vector.csv) · [R4 concordance](results/r4.csv)

The comparison page embeds local copies of selected app images and excerpts of [R4 Appendix B](https://www.unicode.org/L2/L2026/26145r4-codical-maya.pdf#page=74). Keep it private. Search by filename, scalar or catalog ID. Select **Six pilot signs** and click a drawing to enlarge it. The 51 cards cover 50 Thompson-linked possibilities plus Ajaw. They exclude numerals, Mak as a sequence and unresolved assets.

## Pilot

| Reading | Witten drawing examined | App raster ID | Thompson | Pallán | R4 | Evidence to check |
|---|---|---|---|---|---|---|
| na | na_6x3.svg | Tokovinine_A_035 | T23 | A2 | U+15501 p. 74 | Inner arch and three small lobes. Compare abbreviated forms. |
| ka | ka_3x6.svg | Tokovinine_A_048 | T25 | A5 | U+15504 p. 74 | Comb edge. The app PNG is horizontal and R4 is upright. |
| i | i_6x6.svg | Tokovinine_A_193, Carter_T679 | T679 | E25 | U+15550 p. 87 | Ladder between two arcs. |
| ku | ku_6x6.svg | Tokovinine_A_171, Carter_T528 | T528 | F6 | U+15559 p. 89 | Upper cluster and side inset. Compare handedness. |
| chi | chi_6x6.svg | Tokovinine_A_293, Carter_T671 | T671 | H3 | U+15595 p. 99 | Top cleft, lower circle and side strokes. Other T671 records have different readings. |
| mu | mu_6x6.svg | Carter_T19 | T19 | D13 | U+15532 p. 82 | Internal curl. Verify the exact form and proportions. |

Start with na and ka as a small orientation test. Then use i, ku and chi to exercise complete size families. Add mu to test the first column of R4 Table 20, D13 vj D13 vj F6. Completing the six-sign example also needs T20 (U+156CD, Thompson T90), missing from this direct match. Do not substitute another glyph for T20.

## How far the metadata takes us

The app loads glyphMaps, carterGlyphMaps and kettunenHelmkeCalendarGlyphMaps in lib/metadata/class_defs.dart. The snapshot has **852 raster records referencing 851 paths**, including 627 Tokovinine records, 130 Carter, 11 Guillermo Kantun, 20 numbers and 64 calendar variants. This count excludes two Witten layout blanks, inactive test entries, unused files and the older illustrative glyph_metadata.dart. All referenced files exist. Tokovinine_A_330, _401 and _612 each occur twice. The first and last point to differing paths, and _401 has different metadata on the same path. Preserve row, filename and content hash alongside ID.

| Evidence | Records | Interpretation |
|---|---:|---|
| single-cell | 75 | 39 Tokovinine and 36 Carter records map to **39 distinct proposed signs** via one simple Thompson cell. These are catalog matches, pending artwork checks. |
| ambiguous | 13 | Multiple source IDs, competing R4 rows or alternatives. |
| complex-cell | 2 | The Thompson ID appears in a cell with extra material. Inspect original page. |
| unresolved | 131 | Has an identifier but no match under the conservative rules. |
| no-id | 547 | No Thompson ID. Keep for later visual or provenance work. |
| numeral | 20 | KandH0.png through KandH19.png correspond by value to existing U+1D2E0–U+1D2F3, R4 Table 4. Normalize orientation separately. |
| calendar-example / calendar-sequence | 2 / 3 | R4 p. 20 explicitly gives Ajaw as D1 (U+15527) and Mak as P16 vj A5 (U+1566C U+156F1 U+15504). These are semantic leads for the calendar records. Check each variant. |
| calendar-unresolved | 59 | No automatic mapping from calendar order. |

**What counted.** The script extracts 477 consecutive code points, Pallán codes and Thompson cells by PDF coordinates, pp. 74–154. It normalizes leading zeroes in plain T-numbers and retains a single lowercase suffix. Ten multi-entry cells receive additional checks. It never splits a compound into independent equivalents. Missing, uncertain, multi-letter or nonstandard IDs can stay unresolved. R4 has 119 dash entries. The raw Thompson field preserves unexpected content such as ZQ9 on a second line at U+156A0. Review the PDF before interpreting such entries. No use is made of the incidental Unicode values of embedded PDF glyphs.

The app generator can derive a Carter T-number from a legacy identifier. Carter_T743a uses T743 in the record. A trailing app letter need not be a Thompson suffix. Tokovinine_A_035 is an app ID, unrelated to Pallán A35. Thompson T181 occurs at both U+1553B and U+1553C. T145 occurs alone at U+156D7 and in an alternative at U+1550E. Keep these unresolved until a reviewer identifies the drawing.

**Witten.** Of 449 active SVG files, 437 are size variants for 89 readings, six are numeral files 0_6x2 through 5_6x2, and six are placeholders. All 89 have a 6×6 drawing. Forty have all six supported sizes, 48 have four and one has five. Follow lib/metadata/witten_glyphs.dart for b_a → ba, ch_a → ch'a and tzi_x3 → 3×3. The six numeral files are outside that phonetic loader. I checked their shapes against their filenames. The zero form, dots and bar provide existing numeral candidates. No automatic composition of higher values is assumed.

Matching Witten readings to the raster phonetic field yields **31 families with leads**, including 27 with one candidate in this dataset and four with multiple candidates (che, ja, mi, to). The remaining 58 lack a lead by this method. These counts overlap the raster results. A lone candidate can be wrong. Witten a_6x6 looks quite different from N18 despite the Carter T743 bridge. Hold it for review. Multiple readings also point to T220. Visual comparison is especially important because the proposal covers codical writing while the app includes other periods and media.

## Implementation sequence

1. **Freeze a reviewed manifest.** Copy results/pilot.json to a separate decisions file. Keep a stable sign ID, scalar or sequence, catalog sources, asset hashes, source attribution, variant sizes, intrinsic orientation, reviewer, notes, and separate identity and rights decisions. All supplied flags start false. Keep unknowns out of cmap. Preserve separate mappings for historical variants and alternate styles. Never assign the app's layout blanks to R4 editorial characters by name alone.
2. **Confirm source permissions.** Establish the applicable terms for Tommy Witten's SVGs, including modification and embedded font distribution. Carter records say CC BY-SA 4.0. The app has a legacy CC BY-NC 3.0 default for Tokovinine which can also flow into unrelated records. Calendar records explicitly lack a license. Verify each source directly, carry credits and required notices into the font, and keep separate builds where appropriate. Avoid tracing PNGs until cleared. Retain rasters as comparison material.
3. **Implement a separate SVG source builder.** Read only approved files from a private staging directory. Record viewBox, actual ink bounds, bearings and optical margins. Resolve Illustrator CSS classes and grouped selectors. The snapshot uses paths, lines, polygons and polylines, with open strokes, rounded joins and white fills. Expand strokes and resolve painted overlaps and white knockouts in order. Convert cubic curves to bounded-error quadratic contours, correct winding and flip SVG y-down once. Preserve holes. Compare a rasterization of each outline to the original at multiple sizes. A raw SVG path import would lose stroke widths and counters.
4. **Teach MOT about size variants.** In a new metadata revision map each approved sign to specific source glyphs by target width and height. Use half-cell integers (12 units per side) for 1.5-cell forms. Keep one cmap entry per scalar and select drawings contextually in mot/font.py before transforms. Cache on source variant as well as size and transformation. Start with exact dimensions and an explicit per-sign fallback list. Keep a safe margin and aspect ratio instead of stretching every ink box to fill its role. Generate reference paths from the same approved source for SVG display while retaining the independent parser and positioning calculations. Preserve the v1 synthetic test suite.
5. **Calibrate composition separately.** App affix, rotation and orientation describe contextual presentation. Compare each to the R4 default before applying explicit transforms. Some app templates use sevenths horizontally and sixths vertically. Map normalized geometry rather than copying grid indices. Of 512 entries in infix_regions.json, 88 are labeled highConfidence, 270 reviewRequired and 154 noSuitableRegion. Only ten single-cell records have a highConfidence host hint. Reproject [x,y,w,h] to [x,1-y-h,w,h] for y-up after accounting for cropping, padding and orientation. For Tokovinine_A_171 the unadjusted conversion is [0.0783,0.16,0.43,0.22]. A region on that PNG is no proof of an IJ pairing or a usable region in the Witten form. Require explicit pair and ligature recipes.
6. **Accept or reject the pilot.** Check silhouettes, tiny counters, relative stroke weights and baseline at 24, 48 and 120 px. Run the existing compiler, sanitizer, hb-shape, hb-view and CoreText checks on a separate real-art font. Assert correct source variants, one block advance, no visible markers, unaffected adjacent spans, correct damage orientation and unchanged synthetic tests. Test the Table 20 column and Table 21 vertical reflection of U+15532. Add the next families only after a reviewer accepts a proof sheet and both decision fields are satisfied.

## Reproduce and maintain

This historical audit now lives in MayaWriting/research. It used the app working tree based on 7062f01a8073634ef3addde4be1174c580b7517a and the linked AncientMayaAppAssets tree based on 247a4219b124d730c82218c6b1959b0d1fd05139, including uncommitted files. The CSV and SVG hash list identify the inspected drawings. No app build or Dart execution is needed. The extractor understands the current literal maps and calendar declarations only. Review it after schema changes. The checks are snapshot assertions, not scholarly validation.

Set APP_CHECKOUT to the app directory. From this directory, with Python 3.11+ and Poppler installed, download the exact [R4 PDF](https://www.unicode.org/L2/L2026/26145r4-codical-maya.pdf). The R file in MayaWriting is older. The tool verifies the R4 SHA-256 recorded in MayaOpenType/spec/README.md.

```sh
curl -fLsS https://www.unicode.org/L2/L2026/26145r4-codical-maya.pdf -o /tmp/motr4.pdf
python3 audit.py "$APP_CHECKOUT" /tmp/motr4.pdf refreshed
python3 check.py refreshed
```

Use a fresh output directory, compare with results, and keep manual decisions separate. Local comparison images are for study only. Neither the inventory nor the pilot list is an approved font input.
