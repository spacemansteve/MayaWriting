import { encode, signs } from "./codec";
import { t } from "./i18n";

export function fontCoverage() {
  const codes = [...signs.values()].map(s => s.cp);
  const privateCount = codes.filter(cp => cp >= 0xe000 && cp <= 0xf8ff).length;
  const draftCount = codes.filter(cp => cp >= 0x15500 && cp <= 0x156ef).length;
  return t("Of the {total} syllabic signs in Maya Witten, {private} use code points in Unicode’s Private Use Area. The other {draft} use the code points listed in revision R4 of the Unicode proposal.")
    .replace("{total}", String(privateCount + draftCount))
    .replace("{private}", String(privateCount))
    .replace("{draft}", String(draftCount));
}

const button = (id: string, title: string, label = title) =>
  `<button id="${id}" aria-label="${title}" title="${title}">${label}</button>`;
const select = (id: string, title: string, items: string[]) =>
  `<select id="${id}" title="${title}" aria-label="${title}">${items.map((x) => "<option>" + x + "</option>").join("")}</select>`;
const number = (
  id: string,
  title: string,
  value: number,
  min = 1,
  max = 300,
  step = 1,
) =>
  `<input type="number" id="${id}" aria-label="${title}" title="${title}" value="${value}" min="${min}" max="${max}" step="${step}">`;
const paint = (id: string, title: string) =>
  `<input type="color" value="#202725" id="${id}" aria-label="${title}" title="${title}">`;
export function toolbar(families: string[]) {
  const historyArrow = `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3 3 7l4 4M3 7h9a4.5 4.5 0 0 1 0 9H6"/></svg>`;
  const align = (i: number) =>
    `<svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" stroke-width="1.5"><path d="M1 3h14M${1 + i * 3} 8h8M1 13h14"/></svg>`;
  return `
<div class="mast">
<span class="logo" role="img" aria-label="Pakal Notebook" title="Pakal Notebook">${encode(["pa"])}</span>
<div class="identity"><div class="titleLine"><input id="name" spellcheck="false" autocorrect="off" autocapitalize="off" aria-label="Document name" maxlength="200" placeholder="Untitled document"><small id="state"></small><span id="hint" role="status"></span>
<label class="language"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4"><circle cx="10" cy="10" r="8"/><ellipse cx="10" cy="10" rx="3.5" ry="8"/><path d="M2 10h16"/></svg><span></span>▾
<select id="language"><option value="auto"></option><option lang="en" value="en">English</option><option lang="es" value="es">Español</option></select></label></div>
<nav aria-label="Document menus">
<details><summary>File</summary><section>
${button("new", "New")}${button("open", "Open")}${button("recent", "Recent documents")}${button("draft", "Recover last draft")}<hr>
${button("save", "Download editable copy (.pakal.json)", "Download <small>.pakal.json</small>")}${button("export", "Export HTML")}
<small>Keep the font beside exported HTML.</small><hr>
<strong>Page setup</strong><label>Paper ${select("paper", "Paper", ["Letter", "A4"])}</label><label>Margins (in) ${number("margin", "Margins", 0.8, 0.1, 3, 0.05)}</label><hr>
${button("print", "Print / Save as PDF", "Print")}
</section></details>
<details><summary>Edit</summary><section>
<button data-command="undo">Undo</button><button data-command="redo">Redo</button><hr>
<button data-action="notation">Paste as Maya notation</button>
</section></details>
<details><summary>View</summary><section><button data-action="panel">Palette</button>${button("inspect", "Inspect glyphs")}</section></details>
<details><summary>Insert</summary><section><button data-action="insert">Glyph block</button>${button("break", "Page break")}<hr>${button("table", "Insert 2 × 3 table")}${button("row", "Add row")}${button("remove", "Remove table")}</section></details>
<details><summary>Format</summary><section>
<label>Latin font ${select("family", "Latin family", families)}</label>
<hr><strong>Paragraph spacing</strong>
<label>Line height ${number("leading", "Line height", 1.45, 1, 4, 0.05)}</label>
<label>After (pt) ${number("gap", "Paragraph spacing", 9, 0, 100)}</label><hr>
${button("clear", "Clear formatting")}
</section></details>
<details><summary>Maya</summary><section>
<button data-action="edit">Edit glyph block</button><hr><small id="scope"></small>
<label>Glyph color ${paint("ink", "Maya color")}</label>
${button("ochre", "Red ochre", "<i></i> Red ochre")}
<label>Raise (em) ${number("rise", "Baseline shift", 0, -2, 2, 0.05)}</label>
${button("reset", "Reset Maya overrides")}<hr>
<small>Whole document</small>
<label>Block gap (em) ${number("blockGap", "Gap between adjacent Maya blocks (em)", 0.1, 0, 1, 0.01)}</label><hr>
<small id="font"></small>${button("load", "Load font")}
<a href="./UnicodeExplorer.html" target="_blank" rel="noopener">Unicode Explorer ↗</a>
</section></details>
<details><summary>Help</summary><section>
<a href="./keyboard.html" target="_blank" rel="noopener">Keyboard guide ↗</a><hr>
${button("lesson", "Sample lesson")}${button("workshop", "Composer examples")}${button("specimen", "Type specimen")}<hr>
<a href="https://www.unicode.org/L2/L2026/26145r4-codical-maya.pdf" target="_blank" rel="noopener" title="Proposal to Encode Codical Maya Hieroglyphs · L2/26-145R4">Unicode Maya draft (PDF) ↗</a><hr>
<a href="mailto:AncientMayaApp@gmail.com">Feedback</a>
${button("about", "About")}
</section></details>
</nav></div></div>
<nav class="tools" aria-label="Formatting and writing">
<div id="switches">
<span id="modeLabel">Input mode</span>
<div class="modes" role="group" aria-labelledby="modeLabel">
<button data-action="latin">Latin</button>
<button data-action="maya">Maya</button>
</div>
</div>
${button("undo", "Undo", historyArrow)}${button("redo", "Redo", historyArrow)}<b></b>
${select("kind", "Paragraph style", ["Body", "Heading", "Subheading"])}<b></b>
${button("smaller", "Decrease point size", "−")}${number("size", "Latin and Maya point size", 50)}${button("larger", "Increase point size", "+")}<b></b>
${button("bold", "Bold", "<strong>B</strong>")}${button("italic", "Italic", "<em>I</em>")}${button("underline", "Underline", "<u>U</u>")}${paint("color", "Text color")}
<details><summary aria-label="Alignment" title="Alignment">${align(0)}</summary><section>
${["left", "center", "right"].map((a, i) => button(a, "Align " + a, align(i) + " Align " + a)).join("")}
</section></details>
<button data-action="panel" title="Show or hide palette" aria-label="Palette"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="1" y="2" width="14" height="12" rx="2"/><path d="M10 2v12"/></svg></button>
</nav>
<dialog id="aboutDialog" aria-label="About">
<button id="closeAbout" aria-label="Close" autofocus>×</button>
<p class="caution">We built this experimental editor to show what’s possible with traditional Maya writing on a computer. It’s not ready for serious work yet. Known bugs can cause the editor to freeze, and you may need to reload the page.</p>
<h2>Glyphs and typeface</h2>
<p>Tommy Witten studied under Don Crisanto Kumul. He drew the glyphs for Maya Witten, the experimental OpenType font used in this editor. The font design draws on ideas from Alexandre Bassi’s article <a lang="en" href="https://sei.berkeley.edu/2025/12/30/from-stone-to-screen/" target="_blank" rel="noopener"><cite>From Stone to Screen: Designing a Maya Hieroglyphs Typeface from the Classic Period</cite></a>.</p>
<p class="credits"><a download href="./ARTWORK-LICENSE.txt">Original glyph drawings © Tommy Witten · CC BY 4.0</a><br><a download href="./OFL.txt">Maya Witten 0.1 · SIL Open Font License 1.1</a><br><a download href="./LICENSE">Editor code · MIT</a> · <a download href="./THIRD-PARTY-NOTICES.txt">Third-party notices</a></p>
<p id="fontCoverage"></p>
<h2>Glyph blocks</h2>
<p>The editor uses control characters to arrange glyphs into blocks. These controls are defined in <cite lang="en">Proposal to Encode Codical Maya Hieroglyphs</cite>.</p>
<p class="credits">Dr. Des. Carlos Pallan, Dr. Andrew Glass, Céline Tamignaux, Nick Sahler<br><span>Version 1.2, September 1, 2026.</span></p>
<a href="https://www.unicode.org/L2/L2026/26145r4-codical-maya.pdf" target="_blank" rel="noopener">View the R4 revision used by this editor (PDF) ↗</a>
<h2>Ancient Maya App</h2>
<p>This editor grew out of Ancient Maya App. You can use the app to learn the basics of traditional Maya writing and memorize several hundred glyphs.</p>
</dialog>
<dialog id="recents" aria-labelledby="recentTitle">
<div class="recentHead"><strong id="recentTitle">Recent documents</strong><button id="closeRecent" aria-label="Close" autofocus>×</button></div>
<p>Copies in this browser only. Download a file to keep it.</p>
<div id="recentList"></div>
</dialog>
<div id="notice" role="status"></div>
<div id="warning" role="alert"></div>
<aside hidden>${button("raw", "Copy block")} <code></code></aside>
<input hidden id="json" type="file" accept=".json"><input hidden id="ttf" type="file" accept=".otf,.ttf">
`;
}
