# MayaWriting

Compose Maya blocks with Tommy Witten’s drawings and the experimental R4 layout controls. The Study font uses local private assignments for unresolved entries. See the [sign catalog](spec/syllabary.json), [Study guide](SYLLABARY.md) and [pilot notes](WITTEN.md).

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
python browser_syllabary.py
```

Open [Study.html](build/syllabary/Study.html) in a browser. [ui.html](build/syllabary/ui.html) runs the browser checks. These files are generated locally. To work on the compiler interactively use `python -m pip install --no-deps -e ../MayaOpenType`. Recreate virtual environments after moving checkouts.

## Sources and history

The [artwork inventory](artwork/README.md) documents the copied vectors. The [research folder](research/PLAN.md) holds the historical app audit, scripts and text snapshots. Its comparison images, generated review page and proposal PDF are separate local research resources. The optional audit refresh needs the app and pinned PDF.

This history was extracted from the local spacemansteve/font-tools fork through 18f9a25. Original commit IDs are in source trailers. Older commits describe the combined project. The original repository notice is in MICROSOFT-LICENSE.txt. Keep this checkout private pending review of publication permissions for code, artwork and generated fonts.
