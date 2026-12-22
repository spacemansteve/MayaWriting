# MayaWriting

**[Launch the editor](https://spacemansteve.github.io/MayaWriting/)** · **[Open Unicode Explorer](https://spacemansteve.github.io/MayaWriting/UnicodeExplorer.html)**

MayaWriting hopes to be a text editor that supports traditional Maya writing as well as alphabetic.  Its browser-based editor uses the Maya Witten font to arrange glyphs into blocks as you type. The Unicode Explorer page shows how each block is represented as a sequence of characters and how the proposed Unicode controls shape its layout.

To type glyph blocks, first make sure Input Mode is set to Maya.  To create a glpyh block for "tun" type the letters tunu then space.  As you type the phonetic glyphs populate the glyph block.  Use the space or return key to complete the current glyph block and move on the the next glyph block.  In this example, the final "u" in tunu is important and can not be left out.

**Tommy Witten drew the glyphs** for Maya Witten, the experimental OpenType font at the heart of this project. He studied under Don Crisanto Kumul.

> **Early experimental release.** The editor has known bugs and can freeze. You may need to reload the page.  Browser recovery can lose changes. Please keep important work elsewhere.

## Three ways to explore Maya writing

- **[Text editor](notebook/README.md)** — Write Maya and Latin text together, revise individual blocks and print a document. Choose English or Spanish user interface with the globe menu.
- **[Unicode Explorer](SYLLABARY.md)** — Inspect the code points behind a glyph block. Change a horizontal join to a vertical join, add grouping controls or adjust the space each sign receives.
- **[Maya Witten 0.1](FONT-REVIEW.md)** — Build the font from 437 sign drawings and six numeral drawings. Many are different shapes of the same sign, drawn to fit different positions in a block.

The editor grew out of **Ancient Maya App**, which helps learners explore traditional Maya writing and memorize several hundred glyphs. This project takes the next step by giving people a place to write.

## Create local development environement

One checkout contains the artwork, a [pinned copy](compiler-revision.txt) of the compiler and the editor. The steps below use a macOS or Linux shell, Python 3.14, Node.js 25.7 and npm 11. Install the HarfBuzz tools `hb-shape` and `hb-view` first. Homebrew provides them in `harfbuzz` and Ubuntu in `libharfbuzz-bin`.

From the MayaWriting directory, build the fonts and start the editor.

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-art.txt
python -m pip install --no-deps vendor/MayaOpenType
./test_witten.sh
./test_syllabary.sh
cd notebook
npm ci
npm run dev
```

Open [the local editor](http://localhost:5173/) and leave the terminal running. The default font loads in your browser without a system installation.


## Acknowledgements

- **Tommy Witten** created the [original glyph drawings](artwork/README.md). The font adapts his drawings to the proportions of each block.
- **Alexandre Bassi** described type design techniques that informed this work in [From Stone to Screen: Designing a Maya Hieroglyphs Typeface from the Classic Period](https://sei.berkeley.edu/2025/12/30/from-stone-to-screen/).
- **Carlos Pallan, Andrew Glass, Céline Tamignaux and Nick Sahler** describe the control characters used here in [Proposal to Encode Codical Maya Hieroglyphs, revision R4](https://www.unicode.org/L2/L2026/26145r4-codical-maya.pdf).
- Catalog records associated with **Alexandre Tokovinine** and **Nicholas Carter** helped us compare readings and Thompson numbers. The [research notes](research/PLAN.md) explain the evidence and its limits. The font uses Witten’s drawings.

## Feedback and contributions

Report a problem in [GitHub Issues](https://github.com/spacemansteve/MayaWriting/issues) or email [AncientMayaApp@gmail.com](mailto:AncientMayaApp@gmail.com). Include your browser, operating system, what you typed and the result you expected. For a proposed sign correction, include a reading, Thompson number and source when available. Please omit private documents and images you lack permission to share.

For editor changes, run `npx playwright install chrome webkit` and `npm run test:ci` from `notebook` after the build above. The tests cover composition, both interface languages, Thompson lookups and hosting under a project directory.

For compiler changes, work in [MayaOpenType](https://github.com/spacemansteve/MayaOpenType) alongside this checkout. Install it with `python -m pip install --no-deps -e ../MayaOpenType` from the MayaWriting root. To refresh the bundled copy, record the full tested commit in `compiler-revision.txt`, run `./refresh-compiler.sh` and review the diff for obsolete files.

This repository was extracted from the spacemansteve/font-tools fork through `18f9a25`. Earlier commits describe the combined project. Source commit trailers preserve the original identifiers.

## Copyright and licenses

- Original code, including the editor and MayaOpenType snapshot, © 2026 Steve McDonald, [MIT](LICENSE). Retain the [Microsoft notice](MICROSOFT-LICENSE.txt).
- Original SVG drawings © Tommy Witten, [CC BY 4.0](artwork/LICENSE.txt). Please credit Tommy Witten as the original glyph artist and indicate changes.
- Maya Witten fonts, version 0.1, [SIL Open Font License 1.1](OFL.txt). Tommy Witten designed and drew the glyphs. Steve McDonald developed the font software. Include OFL.txt when distributing the fonts.
- Research tables, third-party materials and comparison images are outside the code license. See [research provenance](research/PLAN.md). Keep local comparison excerpts private.

See the [third-party notices](notebook/THIRD-PARTY-NOTICES.txt) for libraries included in the editor.

## GitHub Pages

The editor uses relative URLs. After building the fonts, run `npm run test:ci` in
`notebook` with the CI dependencies installed. It builds `notebook/dist` and runs
the editor tests, including a Chrome and WebKit check under `/MayaWriting/`.
The test rejects unexpected distribution files and checks both keyboard guides,
Unicode Explorer, styles, font loading and license notices. Local development
continues to use `npm run dev` at the site root.

Publication is opt-in. The site includes the downloadable font and the original
SVGs embedded in Unicode Explorer. For a public repository,
choose **Settings → Pages → GitHub Actions** and set the repository Actions
variable `MAYA_WRITING_PAGES` to `enabled`. The next successful push to main
will publish only the tested `notebook/dist` directory. Pull requests and manual
runs cannot deploy. Remove the variable to stop future deployments. Unpublish
an existing site separately in Pages settings.
