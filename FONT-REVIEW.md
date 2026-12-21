# Maya Witten release review

Keep this build private under the current [release instructions](RELEASE.md).
The compiled [Maya Witten font](build/syllabary/study/MayaWitten.ttf) has 146
character mappings. Of 92 syllabic entries, 50 use private codes and 42 use
proposed R4 codes. The remainder are 32 experimental controls, 20
[standard numerals](https://www.unicode.org/charts/PDF/U1D2E0.pdf), space and
a test X. Size drawings and generated layout glyphs do not each need codes.

The [Unicode pipeline](https://www.unicode.org/alloc/Pipeline.html) lists
U+15500–U+156DC, U+156EC–U+156EF and controls U+156F0–U+1570F as provisional.
Recheck individual assignments and control semantics before every migration.
The [R4 chart](https://www.unicode.org/L2/L2026/26145r4-codical-maya.pdf#page=74)
is the project's working reference. Its 477-row [local crosswalk](research/results/r4.csv)
does not cover the entire 481-character pipeline entry.

## Current Thompson review

The [app snapshot](spec/witten_thompson.json) from backup 2026-12-20_174948
supersedes the initial leads below. It confirms 76 forms, including 35 still private
forms and 27 R4 matches from four migrations. The latest seventeen have visual approval. The other 15 private forms still need identification. The R4 evidence
for je remains available independently. Review po, wa, yi, yu, ja, k_o and
ka_square before using their older R4 candidates, which disagree with the
confirmed numbers. Thompson identification alone does not assign a code.

Run `python proof_syllabary.py artwork/witten` after the font build to validate
the snapshot and update the Maya Witten catalog and index. In notebook, run
`npm run build` for the distribution or `npm run dev` for local use.
After `npm run build`, `node thompson.test.mjs` checks both palettes using a temporary preview server.

## Historical leads for the 77 private entries

Use the editable [review sheet](research/witten-review.csv). Form is the
[manifest](spec/syllabary.json) ID. Artwork paths are relative to
[the drawing folder](artwork/witten). App leads are a snapshot of
AncientMayaApp/output/thompson/witten.csv, matched by form and filenames.
They reflect readings in other collections. R4 leads come from the manifest
and local crosswalk. Neither column establishes Tommy's intended sign.

1. Start with 10 single, unshared leads. For **a**, compare all four sizes
   with N18 on page 128 and ask Tommy for the source of the drawing.
   Record the specific distinguishing details and any counterevidence.
2. Resolve five shared leads. Compare square ka, je and ji with their
   existing counterparts. Check k'o and ke against each other. If two
   drawings represent one character, preserve the artwork as selectable
   variants and retain a way to recover the original form from old text.
3. Adjudicate four multiple leads. For **ja**, T0181 occurs at both
   U+1553B and U+1553C on page 84. Preserve suffixes and check both images.
4. For 24 app-only leads and 34 remaining entries, seek drawing references
   and independent catalog identifications. A valid sign may lack an R4
   equivalent. Leave it private if unresolved or outside the repertoire.

Fill the last four columns with evidence and a signed decision. Record
disagreements between sizes separately before splitting a form. Review the
15 existing matches too before claiming conformance. Editing the sheet
does not change the font.

## Before sharing a test build

- Confirm permission for the intended recipients, font embedding, redistribution
  and any included drawings or comparison materials. Agree on credit and
  license terms. Keep third-party reference images out of the package.
- Add version and agreed rights metadata. Name IDs 0, 5, 13 and 14 are absent
  in the inspected Maya Witten font. Keep the unique ID and font revision consistent
  with the version. Decide whether the test X belongs in the distributed font.
- Bundle the exact manifest, input examples, font version and known limitations.
  Label the build experimental. Explain that copied text requires matching
  software and that the R4 subset also uses provisional assignments.

## Before a stable release

- Document the breaking change to profile v5. The 27 retired private codes have no aliases.
- Rebuild and run [the existing checks](SYLLABARY.md), sanitize the final font,
  and test actual target apps on macOS, Windows and mobile. Check small sizes,
  line clipping, selection, deletion, fallback, copy/paste and PDF embedding.
  Document unsupported joins and show how to enter and recover examples.
- Publish a coverage table, change log and migration notes. If assignments
  remain provisional, keep that edition explicitly experimental.
