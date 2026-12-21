# Pakal Notebook verification · 20 December 2026

## Baseline

The original [Unicode Explorer](../build/syllabary/UnicodeExplorer.html) is built from [syllabary.html](../syllabary.html), [assembly/editor.js](../assembly/editor.js), [syllabary.json](../spec/syllabary.json) and the Witten compiler. Its embedded Witten preview uses 175px/1 and preformatted text. Copy text and the preview copy handler emit plain Unicode from rawText(), excluding temporary completion signs. The embedded preview includes a guide. Its SHA-256 is 43f3a625f669f3610fe80e27cf5eec64cdd896eb2046c46facbbc19f728b9b69.

The baseline used the standalone build/syllabary/study/MayaWittenStudy.ttf, SHA-256 **522b353e364343c3dd47d63e1672282c0f59e8775137a642b3a91cba1684435b**. Profile witten-study-r4-v1 covers 92 syllabic entries (77 private) and numerals 0–19. prepare.mjs extracts records, controls, layout rules and analyze() from the built page. Regenerate on each build. Review mapping changes before bumping the profile. Assignments are experimental.

parser.ts uses scalar arrays, consumes each complete expression by its token count and keeps a failed run intact. The reserved ranges only flag unknowns. A missing token must never reach analyze as undefined because Study interprets it as an unfinished preview. U+155FF exercises this regression. A lone bu followed by U+156F0 exercises incomplete input. The editor uses one inline-block per atomic node to keep adjacent expressions separate, with native shaping inside each. ProseMirror selection positions stay separate from scalar counts.

## Observations

| Browser and Study build 522b353e | Fixture | Render | Copy-back | Restart and reopen | HTML appearance / text | PDF appearance | PDF extraction |
|---|---|---|---|---|---|---|---|
| Chrome 159.0.8154.108 | ba-la-ma | Pass | Pass, real clipboard | Pass | Pass / Pass | Pass | Fail |
| Chrome 159.0.8154.108 | Other nine below | Pass | Pass, event data | Pass | Pass / Pass | Untested | Untested |
| Playwright WebKit 27.2 | All ten | Pass | Pass, event data | Pass | Pass / Pass | Untested | Untested |
| Safari on macOS | All | Untested | Untested | Untested | Untested | Untested | Untested |

The event tests copy the full mixed selection via cut, compare its plain text including blank paragraphs, and exercise Unicode Explorer import and copy for each fixture. Only Chrome's separate keyboard test exercised the operating system clipboard. The HTML checks load a standalone file with its sibling font. Visual comparisons are qualitative. The Chrome captures occasionally differ by a few antialiased edge pixels. The original and editor show the same small pointed edge on the lower right of ma at display size.

| Image index | Unicode Explorer example | Ordered hexadecimal Unicode scalars |
|---|---|---|
| 0 | bu | 15534 |
| 1 | ba-la-ma | E001 156F0 E023 156F1 E028 |
| 2 | Horizontal | 15534 156F0 1554C |
| 3 | Vertical | 15534 156F1 15534 |
| 4 | Group | 156FC 15534 156F0 15534 156F0 15534 156FD 156F1 E042 |
| 5 | Transform and red | 15529 156F9 156F4 |
| 6 | Damage | 15534 15704 |
| 7 | Weight | 15534 156FE 156F0 156FC 15534 156F1 15534 156FD |
| 8 | Numeral | 1D2F3 156F1 15529 |
| 9 | Nested | 156FC 156FC 15534 156F0 15559 156FD 156F1 E042 156FD 156F0 1554C |

[Evidence folder](evidence/) contains paired browser-study-index and browser-editor-index PNGs at 175 CSS px, 100% zoom, white background. [Chrome reference](evidence/chrome-study-1.png) and [editor](evidence/chrome-editor-1.png). The test compares each string with the model in downloaded JSON, reopened DOM, exported HTML and copied selection. Unknown runs intentionally show a warning or fallback. The HTML test ends in a deliberately incomplete join.

**PDF** — Chrome print engine, Letter 612 × 792 pt, 0.8 in CSS margins, scale 1, no browser headers or footers. Two pages confirmed with pdfinfo. The centered 60 pt block was inspected at 500 dpi. Lines and the manual break look correct. Poppler pdftotext moves both joiners after the signs and adds whitespace for E001 156F0 E023 156F1 E028. See [extracted text](evidence/pdf.txt). Do not use PDF as the text archive.

**Regression checks** — production TypeScript and Vite build passed. The roughly 1 MB JavaScript bundle includes the Study layout data and triggers a Vite size warning. Chrome and WebKit passed the parser, mixed text, cut/undo/redo, malformed run, HTML-only paste, draft recovery, table creation, A4 and page break, invalid document, simulated missing digest and font reselection checks. Chrome additionally passed independent formatting, real styled clipboard duplication, adjacent delete/undo, R4 replacement and invalid file retention. MayaWriting passed 7 Python tests with WITTEN_ART=artwork/witten. MayaOpenType passed 24. No publishing performed.

## Manual Safari and workshop checklist

- Open both pages at 100%. Compare the default and weighted group with the 175 px references. Paste between words, copy back and check Inspect. Try hardware arrows, Shift, Delete, undo and redo, including accented text.
- Duplicate an ochre block. Check whether Safari keeps custom clipboard data. A browser that strips it will paste the exact plain string without styling.
- Save a lesson, quit Safari, reopen the JSON and try selecting the font again. Verify the adjacent HTML and font locally.
- Print the specimen at 100% with headers off. Check the second page, color, the 60 pt block and extracted scalars. Choose the preferred working size and baseline with Tommy.

## Study size revision

The earlier standalone Study build had SHA-256 b9b315a0fd645dda9215a71eabab94a6eadd8073338cda4b5c278fdf2dfeb158. The original results above describe the earlier 1000-unit build. The new 850-unit build changes only head, hhea and OS/2. At 30 pt Chrome measured ba-la-ma at 27.66 CSS pixels versus Georgia H at 27.71. WebKit measured 27.66 versus 27.70. Both passed 672 width checks and 443 artwork variant checks on the generated Study test page.

After rebuilding Maya Witten, run python browser_syllabary.py in MayaWriting to generate ui.html. Restart the Notebook development server and run node metrics.mjs from notebook. Older files may warn about a different build. To adopt the new size, choose Load font, select ../build/syllabary/study/MayaWitten.ttf and save a new copy.
