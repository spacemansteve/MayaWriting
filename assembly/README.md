# Maya Witten Assembly lab

Open [Assembly.html](../build/assembly/Assembly.html) in a browser. The editor contains the font. [Unicode Explorer](../build/syllabary/UnicodeExplorer.html) and its font are separate. Both use the same provisional R4 and private codes. Keep the text and font together.

## Try it

The first preset shows three bu signs above tu. The second puts tu under the last bu because vertical joining has precedence. Compare the two Weight presets, then try tu, ku, pu, mu and lu from the U palette. A trailing joiner previews a vacant slot. The editor temporarily closes unfinished groups to preview their geometry. Copy text preserves the actual tokens, omitting temporary closures and the U+E100 preview sign.

## Rebuild

From MayaWriting with the project environment active, run the following commands. The first step builds the usual Maya Witten sources if absent or stale. The second builds and tests the experimental edition only.

```sh
./test_syllabary.sh
python assembly/build.py
python assembly/browser_check.py build/assembly/Assembly.html
```

Open build/assembly/ui-check.html for the preset and typing check. The compiler reads the Maya Witten source font, metadata and the sibling or installed mot library. Use the version in compiler-revision.txt with fill_cell support. The generator uses the shared syllabary.html template and verifies its injection points.

## Shared implementation

The compiler now lives in MayaOpenType under `mot/assembly.py`. Maya Witten and R4 select it in their generated metadata. The lab builds independently from the Maya Witten source with its own name and editable preview mapping. Unicode Explorer and the lab share editor.js and the layout inspector. The frozen pattern list under tests keeps old successful cases active even if a generator rule disappears.

## Design

GSUB consumes orientation and color first. Expand inserts a pending location before each sign. Assemble matches a bounded set of structural classes, rewrites pending locations, selects glyphs by dimensions and hides consumed controls. Bases expands the first location after the length-preserving substitutions. This avoids invalidating subsequent lookup indices. The quadrat base advances 600 units. GPOS mark attaches each reusable location to that base. Two mkmk lookups attach drawings to locations and damage to drawings. Only the special ba–la–ma recipe names individual signs. Markers are shared across the repertoire.

This is a bounded experiment. Horizontal and vertical runs support one through six signs. Either or both operands of a binary join can be signs or bracketed perpendicular runs of one through six signs. Each accepts an independent postfix C1, C2 or C3 (default 3). For example, `bu C1 hj BS tu vj ku ES C2` divides the block into columns of width 2 and 4. A vertical run can omit brackets when it has no group weight. A two-sign run next to a single sign can also have independent internal weights. A leading weighted group fills the block until joined. Cells must be at least one grid unit in each dimension. Larger regular grouped grids are limited to 60 expanded input glyphs. Selected nested pairs and mixed vertical stacks are supported. Arbitrary nested weights, insertion and ligature controls are outside this build. Use transformed, red or damaged leaves singly or in unweighted pairs. Unsupported expressions can leave triangles. The editor checks structure and guides input, but positioning is entirely in the font.

check.py runs the OpenType sanitizer, compares shaped origins, dimensions, controls and advances with mot.layout, and checks the actual ink bounds. It exercises every pattern through hb-shape using OpenType and, on macOS, CoreText, plus all ordered sign pairs through uharfbuzz. Test mobile and other applications separately before considering a release.
