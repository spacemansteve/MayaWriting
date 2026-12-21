# MayaWriting

Write traditional Maya text, inspect the characters that form a glyph block, and build the font that displays it.

- **[Text editor](notebook/README.md)** — Compose glyph blocks alongside Latin text, edit them in place, and save or print a document. The interface supports English and Spanish. This experimental editor can freeze. Download important work before reloading.
- **[Unicode Explorer](SYLLABARY.md)** — Compare glyph blocks with their code points and see how horizontal and vertical joins, grouping and weights affect layout.
- **[Maya Witten](spec/syllabary.json)** — Tommy Witten’s drawings supply 92 syllabic sign entries. Of these, 42 use provisional R4 assignments and 50 use private codes. The font also includes numerals 0–19. See the [font review](FONT-REVIEW.md) and [original pilot](WITTEN.md).

## Run the editor

On a fresh checkout, [build the fonts and Unicode Explorer](#build-from-sibling-checkouts) first. Then run these commands from the repository root with Node.js 25.7 and npm 11.

```sh
cd notebook
npm ci
npm run dev
```

Open [the editor](http://localhost:5173/) and choose **Help → Composer examples**. To make a block yourself, press **Ctrl+Shift+Y**, type `ba_la|ma` and press Space. Choose **Maya → Unicode Explorer** to inspect the same layout. The editor runs locally and stores recent drafts in the browser. Use **File → Download** to keep a separate copy.

## Build from sibling checkouts

Place MayaOpenType and MayaWriting side by side. The tested compiler revision is in [compiler-revision.txt](compiler-revision.txt). Git repositories remain independent. The only normal build dependency between them is the installed Python package. The app, its assets repository and custom HarfBuzz builds are unnecessary.

From this directory with Python 3.14 and hb-view and hb-shape on PATH, run

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-art.txt
python -m pip install --no-deps ../MayaOpenType
./test_witten.sh
./test_syllabary.sh
```

Open [Unicode Explorer](build/syllabary/UnicodeExplorer.html) in a browser. [ui.html](build/syllabary/ui.html) runs the browser checks. These files are generated locally. To work on the compiler interactively use `python -m pip install --no-deps -e ../MayaOpenType`. Recreate virtual environments after moving checkouts.

## Sources and history

The [artwork inventory](artwork/README.md) documents the copied vectors. The [research folder](research/PLAN.md) holds the historical app audit, scripts and text snapshots. Its comparison images, generated review page and proposal PDF are separate local research resources. The optional audit refresh needs the app and pinned PDF.

This history was extracted from the local spacemansteve/font-tools fork through 18f9a25. Original commit IDs are in source trailers. Older commits describe the combined project. The original repository notice is in MICROSOFT-LICENSE.txt. Keep this checkout private pending review of publication permissions for code, artwork and generated fonts.

## Private builds and releases

For a standalone clone, replace the sibling installation command with `python -m pip install --no-deps vendor/MayaOpenType`. The checked-in compiler snapshot lets CI run without credentials for another repository. It contains only the Python package sources, control definitions, packaging metadata and original notice. Make compiler changes upstream. To update the snapshot with both checkouts present, write the full tested compiler commit ID to compiler-revision.txt, run ./refresh-compiler.sh and review the diff, including any obsolete files, before committing.

GitHub Actions runs both font test scripts on pull requests and pushes to main. It then builds the editor and checks composition, interface languages, Thompson lookups and Unicode Explorer. A successful private main build publishes v0.1.0 only if that release does not already exist. See [release notes](RELEASE.md) for the included files.
