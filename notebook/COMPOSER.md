# Direct entry verification · 20 December 2026

Run from MayaWriting/notebook with the generated Unicode Explorer files present. The [guide](README.md) covers setup and font handling.

```sh
npm ci
npx playwright install webkit
npm run dev
```

Open [Notebook](http://localhost:5173/) and [Unicode Explorer](http://localhost:5173/UnicodeExplorer.html). In another terminal run `npm test` to build and run both suites. Use `npm run clipboard` with the dev server for the separate Chrome system clipboard check. It replaces the clipboard. For the direct suite alone run `npm run build && npm run direct`.

## What is shared

- Unicode Explorer uses the sign palette's data-key, add(), tokens, draw() and rawText(). The page embeds its own guide-enabled preview and keeps its original DOM handlers. prepare.mjs reads its actual records, controls, compiled slot rules and analyze() function into local study.js. The upstream page, fonts and Flutter project are unchanged.
- codec.ts indexes readings, identities and controls. parser.ts shares its scalar decoding. composer.ts holds ordered token positions, unresolved letters, selection, local history and original text. Keyboard, search, palette, sign alternatives and re-entry use the same operations. Only the active block is parsed for editing. A v1 reopen reconstructs the notation from the resolved characters. It cannot recover whether a user originally typed a join or accepted a proposal.
- layout.ts ports the first compatible affix/main role checks and relative order of a subset of quadrats from AncientMayaApp/lib/metadata/quadrat.dart, including 201, 203, 301, 307 and 318. catalog.mjs extracts a local catalog.json snapshot from lib/metadata/glyphs_list.dart and the Study manifest. Refresh with `node catalog.mjs` only when updating those sources. The app's Flutter rendering, artwork substitution and dictionary are not runtime dependencies.
- The experimental ranking considers app template order, minimum cell side, proportions of available Witten variants and stability. It tries both axes at up to five unspecified boundaries plus the two grouped three-sign forms. It never invents weights or transforms. The Study grammar checks each encoded candidate, including groups and vertical-first precedence. The tests check the role templates against the Dart definitions, without running the Flutter engine. Exact app ranking parity for arbitrary readings is untested.
- entry.ts integrates Tiptap and ProseMirror. A transient decoration occupies the original position. The editor freezes document mutations for the draft, retains the selection and original document identity, and checks that identity before applying a single isolated transaction. The native input field receives text and composition events. dock.ts, dock.css, main.ts, ui.ts and samples.ts connect the controls, examples and file actions. The v1 schema and font are unchanged.

## Results

The original browser suite and clipboard check passed before changes. Both passed again after integration. The font was MayaWittenStudy.ttf SHA-256 522b353e364343c3dd47d63e1672282c0f59e8775137a642b3a91cba1684435b with witten-study-r4-v1. Chrome also tested switching to MayaWittenR4.ttf and rejecting an invalid replacement.

| Check | Chrome 159.0.8154.108 | Playwright WebKit 27.2 |
|---|---|---|
| Unicode Explorer buttons, palette, hidden typing and mixed input give the same explicit block | Pass | Pass |
| Keyboard correction, cancel, exact undo/redo and adjacent blocks | Pass | Pass |
| Composition events, multi-character insertion, alternatives and TUUN lookup | Pass | Pass |
| Original v1 sample, 60 pt alternate form, JSON reopen, standalone HTML | Pass | Pass |
| Pasted block editing and read-only incomplete join | Pass | Pass |
| Draft modal, paste during composition, selection replacement, heading and scrolled drawer | Pass | Pass |
| Real cross-page clipboard | Pass | Untested |
| Workshop PDF appearance | Pass | Untested |
| Exact PDF extraction, original specimen | Fail | Untested |

[Before](evidence/before/chrome-editor-1.png) · [Unicode Explorer at 175 px](evidence/chrome-study-175.png) · [Live draft at 175 px](evidence/chrome-live-175.png) · [Dock](evidence/chrome-panel.png) · [Drawer](evidence/chrome-narrow.png) · [One-page specimen](evidence/workshop.pdf). Visual parity was checked at 100% zoom. Chrome PNGs can vary at antialiased edges. The original ba-la-ma PDF extraction failure remains documented in [Results](RESULTS.md).

The parity test clicks ba, vj, la, hj and ma in Unicode Explorer and independently expects E001 156F1 E023 156F0 E028. Replacing la with li changes only E023 to E025. Automatic balama uses E001 156F0 E023 156F1 E028. Other fixed scalar fixtures in composer.test.mjs cover ka (15504), ka_square (E01E), groups, joins, weights, rotation, mirror, numerals and both cross-referenced logograms.

## Boundaries and manual checks

- Study has one ba and two forms each for ka, je and ji. TUUN (Tokovinine_A_171) shares ku U+15559. CHIIT (Tokovinine_A_213) shares lo U+15537. These are cross-references, not distinct encoded readings. Search includes app catalog names and a limited set of English and Spanish glosses. AJAW is reference-only. Study has no insertion or ligature controls. The picker identifies unavailable records. This is not translation.
- Correct incomplete or unsupported expressions before Apply. Editing a preexisting unknown sequence preserves it read-only. A new draft can replace a selection within one paragraph. Finish or cancel it before moving to another position. The palette's component buttons allow targeting operators and groups. A pointer is convenient for those buttons and necessary for dragging the divider. The core typing, sign correction, layout selection and lookup demonstration can use the keyboard.
- Try physical US, Mexican Spanish and Spanish ISO keyboards, actual IMEs and native Safari. These are untested. Verify dead keys, AltGr, focus changes, system shortcuts, clipboard styles and print preview. Automated WebKit is separate from Safari.
