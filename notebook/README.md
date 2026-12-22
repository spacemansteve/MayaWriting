# Pakal Notebook

A local experimental editor for Maya Witten. Double-click **Open Pakal Notebook.command** on this Mac, or open [Notebook](http://localhost:5173/) if the server is running. Keep the server terminal open. [Unicode Explorer](http://localhost:5173/UnicodeExplorer.html) runs alongside it. Choose **Maya → Unicode Explorer** (**Maya → Explorador Unicode** in Spanish) to see how code points and proposed formatting controls form glyph blocks.

## Interface language

Choose English, Español or Automatic with the globe in the upper right. Automatic uses the first supported language in the browser preference list and falls back to English. This browser remembers the choice for this site. For a Spanish recording, choose Español before opening an example or the keyboard guide. Open documents keep their text and formatting when the interface changes.

Unicode Explorer and Unicode PDF retain their original language. The type specimen includes multilingual test text in both versions.

## Direct entry

Choose **Help → Composer examples** for an editable Spanish comparison sheet. Open **Palette** to browse, or leave it closed and press **Ctrl Shift Y** (Control on Mac too). Type `ba|la_ma` then Space. Switch to Latin for punctuation. Try `balama` for automatic layout. Use **View → Inspect glyphs** to see the chosen structure. The panel remembers its width and visibility. Drag its left edge on a wide screen.

Double-click a block or select it and press Enter. Press → twice to select the second sign, type `li`, then Apply or Escape. In the panel, select an individual join or modifier to replace or delete it. Click a selected token again to resume appending. Starting with a palette sign in Latin mode creates a single block and returns to Latin on Apply.

Ordinary paste keeps the existing rich and Unicode import paths. During composition choose Apply, Discard or Return to editing before a paste, save, print, export or document switch. **Edit → Paste as Maya notation** explicitly interprets one expression and previews it for review. Save committed blocks before closing the tab. Unfinished input stays in memory outside the autosaved document.

[Keyboard guide](http://localhost:5173/keyboard.html) · [Printable guide](evidence/keyboard.pdf) · [Editable workshop](evidence/chrome-workshop.pakal.json) · [Workshop PDF](evidence/workshop.pdf) · [Direct entry test report](COMPOSER.md)

## A first handout

1. Choose **Help → Sample lesson** or start on the blank sheet. Change the document name at the top. The heading and text on the page are editable.
2. Open **Maya → Unicode Explorer**. Try the default ba-la-ma or make a block. Click **Copy text**. In Notebook, click between words or select an existing block, then press ⌘V or Ctrl+V. Type normally after the block. Use the arrow keys to leave a selected block.
3. Set the toolbar point size for both Latin and Maya. Select a mixed passage to resize it together. **Format** contains the Latin font and paragraph spacing. **Maya** contains glyph color, red ochre and baseline adjustments. Positive Raise lifts the block and negative values lower it. **Maya → Block gap (em)** sets spacing between adjacent glyph blocks throughout the document. The default 0.1 em gives 5 pt at 50 pt. Zero removes the added gap. With no blocks selected, color and baseline changes apply to document defaults.
4. Choose **View → Inspect glyphs** to see boundaries and scalar values. Orange means an unrecognized or incomplete run. **Copy block** sends the exact string back to the paste field in Unicode Explorer. Use that page for comparison, or edit signs directly in Notebook. Only Maya Witten signs, controls and spaces are supported by that field, up to 128 scalars. The original composer is unchanged.
5. **File → Download** or ⌘S downloads a new UTF-8 .pakal.json copy. Check that the download completed. **File → Open** restores it. **File → Recent documents** lists local copies in this browser, newest first. **Recover last draft** opens the most recent backup. Removing a local copy leaves downloaded files alone.
6. **Help → Type specimen** compares scale, baseline, ink and wrapping. Use **Maya → Load font** to try a local TTF or OTF. The font name and digest identify the build. A successful load cannot verify shaping. If the original build is missing, reselect it or deliberately load a substitute. The encoding stays Maya Witten even with another font.
7. **File → Page setup** sets paper and margins. **Insert** adds page breaks and tables. Tab moves between cells. The screen is continuous. For **Print → Save as PDF** use matching paper, 100% scale, default CSS margins and no browser headers or footers. Check preview. Keep the JSON for editing and exact copy-back.
8. **File → Export HTML** writes static text and CSS. Put the exact font file with its original filename beside it. The default is [MayaWitten.ttf](../build/syllabary/study/MayaWitten.ttf). No font bytes are included in JSON or HTML. Include [OFL.txt](../OFL.txt) if you share the font. Original drawings by Tommy Witten are licensed under [CC BY 4.0](../artwork/LICENSE.txt).

## Development

From MayaWriting/notebook, with Node 25.7 and npm 11 as tested. The current workspace already has the generated assets. In a fresh checkout first follow [the Maya Witten build](../SYLLABARY.md#reproduce) with the sibling MayaOpenType checkout.

```sh
npm ci
npm run dev
```

For a production build and local tests, use another terminal in the same directory. Chrome, Playwright WebKit and Poppler utilities (pdfinfo, pdftoppm, pdftotext) are needed for the browser checks.

```sh
npx playwright install webkit
npm run build
npm test
npm run clipboard
```

The last command needs the dev server running and replaces clipboard contents. The other tests use temporary loopback previews on ports 4193, 4195, 4197 and 4198. To serve the built version after stopping dev, run `npx vite preview --port 5173 --strictPort`. The production directory is dist. There is no backend or account.

Run `npm run test:ci` to repeat the GitHub Actions editor checks. This builds the editor, runs the composer tests, checks English and Spanish in Chrome and WebKit, and verifies both sign palettes and Unicode Explorer in Chrome. It starts its own previews on ports 4197 and 4196. The broader `npm test` suite also exercises macOS keyboard shortcuts, recovery and export.

[Results and manual checklist](RESULTS.md) · [Local sample](evidence/chrome-sample.pakal.json) · [Specimen](evidence/chrome-specimen.pakal.json) · [PDF](evidence/specimen.pdf). Tests regenerate these local files.

### Document recovery

Committed changes are backed up after 600 ms of inactivity and before switching documents, downloading, or hiding the page. Each file opened from disk starts an independent local copy. Resuming a recent document updates its backup. Tabs editing the same snapshot independently can produce two copies with the same title. Use the timestamp and preview to distinguish them.

Local copies are specific to this browser profile and site address. They are visible to anyone using that profile. Clearing site data, closing a private session, or running out of browser storage can affect recovery. Remove unneeded copies in Recent documents to free space. Download important work and verify the file. “Download started” cannot guarantee completion. Uncommitted Maya composition is outside the backup.

### Two-sign layouts

Type `bala` in Assisted mode for a left affix and a main sign. The four affix arrangements use Maya Witten weights 1 and 2. The first syllable stays left or above, even when it is the larger sign. Type `ba_la` or `ba|la` for equal halves. Reopen a pair to choose a new arrangement. Existing custom weights remain available as Custom. Grouped and transformed expressions retain the ordinary Maya Witten controls. Run `node pairs.mjs` with the dev server running to test this interaction.

### Three-sign layouts and new pages

Notebook starts with File → New and places the caret on the page. New documents use 50 pt for Latin text and headings, with Maya at 1× the surrounding text. Previously saved files and built-in specimens retain their typography.

Type `balama`, commit, and double-click the block. The six basic layouts and four weighted affix combinations keep all three signs in reading order. The current layout comes first. Custom weights stay intact unless you choose another layout. Partial input still respects your explicit joins. Run `node pairs.mjs` with the local server running for the two- and three-sign browser checks.
