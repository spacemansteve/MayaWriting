import { Recovery, backups, readBackup, showRecents } from "./recovery.ts";
import { bindUI, languagePicker, language, t, onLanguage } from "./i18n";
import { DraftLayer, install } from "./entry";
import { closeHistory } from "@tiptap/pm/history";
import { Editor, Node, Extension } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { TextStyleKit } from "@tiptap/extension-text-style";
import TextAlign from "@tiptap/extension-text-align";
import { TableKit } from "@tiptap/extension-table";
import { Slice, Fragment, DOMSerializer } from "@tiptap/pm/model";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { NodeSelection } from "@tiptap/pm/state";
import { scan, scalars, profile } from "./parser";
import "./style.css";
import { checked, fileSchema, families, settings } from "./validation";
import type { JSONContent } from "@tiptap/core";
import { EditorState } from "@tiptap/pm/state";

const $ = <T extends HTMLElement = HTMLElement>(s: string) =>
  document.querySelector<T>(s)!;
const Maya = Node.create({
  name: "mayaBlock",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      raw: { default: "" },
      contextPt: { default: 14 },
      sizePt: { default: null },
      scale: { default: null },
      baselineEm: { default: null },
      color: { default: null },
    };
  },
  renderHTML({ node: { attrs: a } }) {
    const size = a.sizePt
      ? a.sizePt + "pt"
      : a.scale
        ? a.scale * a.contextPt + "pt"
        : `var(--fixed,calc(${a.contextPt}pt * var(--scale)))`;
    const style = `font-size:${size};color:${a.color ?? "var(--ink)"};vertical-align:${a.baselineEm == null ? "var(--rise)" : a.baselineEm + "em"}`;
    return [
      "span",
      {
        class: "maya" + (scan(a.raw)[0]?.warning ? " warning" : ""),
        style,
        contenteditable: "false",
      },
      a.raw,
    ];
  },
  renderText: ({ node }) => node.attrs.raw,
});
const plain = (s: Slice) =>
  s.content.textBetween(0, s.content.size, "\n", (n) => n.attrs.raw ?? "\n");
function basePt(level = 0) {
  return prefs.bodyPt ?? [14, 26, 19][level];
}
function paste(text: string) {
  const { state, view } = editor;
  const marks = state.storedMarks ?? state.selection.$from.marks();
  const contextPt =
    Number.parseFloat(editor.getAttributes("textStyle").fontSize) ||
    basePt(editor.getAttributes("heading").level);
  const rows = text.split(/\r\n?|\n/).map((line) =>
    state.schema.nodes.paragraph.create(
      null,
      scan(line).map((p) =>
        p.maya
          ? state.schema.nodes.mayaBlock.create(
              { raw: p.raw, contextPt, scale: 1 },
              null,
              marks,
            )
          : state.schema.text(p.raw, marks),
      ),
    ),
  );
  view.dispatch(
    closeHistory(state.tr)
      .replaceSelection(new Slice(Fragment.from(rows), 1, 1))
      .scrollIntoView(),
  );
}
const Break = Node.create({
  name: "pageBreak",
  group: "block",
  atom: true,
  renderHTML: () => ["div", { class: "break" }],
});
const Spacing = Extension.create({
  name: "spacing",
  addGlobalAttributes() {
    return [
      {
        types: ["heading", "paragraph"],
        attributes: {
          leading: {
            default: null,
            renderHTML: (a) =>
              a.leading ? { style: "line-height:" + a.leading } : {},
          },
          gap: {
            default: null,
            renderHTML: (a) =>
              a.gap != null ? { style: "margin-bottom:" + a.gap + "pt" } : {},
          },
          narrow: {
            default: false,
            renderHTML: (a) => (a.narrow ? { class: "narrow" } : {}),
          },
        },
      },
    ];
  },
});
const mime = "application/x-pakal-v1";
function copy(e: ClipboardEvent, cut = false) {
  const { state, view } = editor;
  if (state.selection.empty || !e.clipboardData) return false;
  const s = state.selection.content();
  e.preventDefault();
  e.clipboardData.setData("text/plain", plain(s));
  try {
    e.clipboardData.setData(mime, JSON.stringify(s.toJSON()));
  } catch {}
  if (cut)
    view.dispatch(closeHistory(state.tr).deleteSelection().scrollIntoView());
  return true;
}
function externalHTML(html: string) {
  const t = document.createElement("template");
  t.innerHTML = html;
  t.content
    .querySelectorAll(
      "script,style,template,noscript,iframe,object,[hidden],head,title,svg",
    )
    .forEach((e) => e.remove());
  t.content.querySelectorAll<HTMLElement>("[style]").forEach((e) => {
    if (e.style.display === "none" || e.style.visibility === "hidden")
      e.remove();
  });
  t.content.querySelectorAll("br").forEach((e) => e.replaceWith("\n"));
  t.content.querySelectorAll("p,div,li,h1,h2,h3,tr").forEach((e) => {
    if (e.nextSibling) e.after("\n");
  });
  notice("HTML pasted as text. Images and formatting omitted.");
  return t.content.textContent ?? "";
}
function receive(e: ClipboardEvent) {
  const d = e.clipboardData;
  if (!d) return false;
  const text = d.types.includes("text/plain")
    ? d.getData("text/plain")
    : externalHTML(d.getData("text/html"));
  if (d.getData(mime)) {
    try {
      const json = JSON.parse(d.getData(mime));
      const first = editor.schema.nodes[json.content[0].type];
      checked(editor.schema, {
        type: "doc",
        content: first.isInline
          ? [{ type: "paragraph", content: json.content }]
          : json.content,
      });
      const slice = Slice.fromJSON(editor.schema, json);
      if (
        plain(slice) === text &&
        [slice.openStart, slice.openEnd].every(
          (n) => Number.isInteger(n) && n >= 0 && n <= 10,
        )
      ) {
        editor.view.dispatch(
          closeHistory(editor.state.tr)
            .replaceSelection(slice)
            .scrollIntoView(),
        );
        return true;
      }
    } catch {
      notice("Using plain text for this paste.");
    }
  }
  if (text) paste(text);
  return true;
}

// CSS sibling selectors skip text nodes and miss blocks inside different marks.
// Use the document's inline sequence for both the editor and HTML export.
function eachGlyph(
  doc: EditorState["doc"],
  visit: (pos: number, paired: boolean) => void,
) {
  doc.descendants((node, pos, parent, index) => {
    if (node.type.name === "mayaBlock")
      visit(pos, parent?.maybeChild(index + 1)?.type === node.type);
  });
}
let spacedDoc: EditorState["doc"] | undefined;
let gaps = DecorationSet.empty;
function blockSpacing({ doc }: EditorState) {
  if (doc !== spacedDoc) {
    const marks: Decoration[] = [];
    eachGlyph(doc, (pos, paired) => {
      if (paired)
        marks.push(Decoration.node(pos, pos + 1, { class: "glyphGap" }));
    });
    gaps = DecorationSet.create(doc, marks);
    spacedDoc = doc;
  }
  return gaps;
}
const editor: Editor = new Editor({
  element: $("article"),
  extensions: [
    StarterKit.configure({
      link: false,
      orderedList: false,
      bulletList: false,
      listItem: false,
      listKeymap: false,
      codeBlock: false,
      code: false,
      blockquote: false,
      horizontalRule: false,
      heading: { levels: [1, 2] },
    }),
    TextStyleKit,
    TextAlign.configure({ types: ["paragraph", "heading"] }),
    TableKit,
    Maya,
    Break,
    Spacing,
    DraftLayer,
  ],
  editorProps: {
    decorations: blockSpacing,
    attributes: {
      "aria-label": "Document",
      "aria-multiline": "true",
      spellcheck: "false",
      autocorrect: "off",
      autocapitalize: "off",
    },
    clipboardTextSerializer: plain,
    handleDOMEvents: {
      copy: (_, e) => copy(e),
      cut: (_, e) => copy(e, true),
      paste: (_, e) => {
        if (!receive(e)) return false;
        e.preventDefault();
        return true;
      },
    },
    handleKeyDown(view, e) {
      const { selection: s, tr } = view.state;
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        const k = e.key.toLowerCase();
        if (k === "z" || k === "y") {
          e.preventDefault();
          return k === "y" || e.shiftKey
            ? editor.commands.redo()
            : editor.commands.undo();
        }
      }
      if (s.empty && ["Backspace", "Delete"].includes(e.key)) {
        const back = e.key === "Backspace";
        if (
          (back ? s.$from.nodeBefore : s.$from.nodeAfter)?.type.name ===
          "mayaBlock"
        ) {
          view.dispatch(
            closeHistory(tr).delete(
              s.from - Number(back),
              s.from + Number(!back),
            ),
          );
          return true;
        }
      }
      return false;
    },
  },
});
function selected() {
  const {
    doc,
    selection: { from, to },
  } = editor.state;
  const blocks: { pos: number; a: Record<string, any> }[] = [];
  if (from !== to)
    doc.nodesBetween(from, to, (n, pos) => {
      if (n.type.name === "mayaBlock") blocks.push({ pos, a: n.attrs });
    });
  return blocks;
}
function changeBlocks(attrs: Record<string, unknown>) {
  const { tr, selection } = editor.state;
  const blocks = selected();
  if (!blocks.length) {
    notice("Select a Maya block first.");
    return;
  }
  for (const { pos, a } of blocks)
    tr.setNodeMarkup(
      pos,
      undefined,
      { ...a, ...attrs },
      tr.doc.nodeAt(pos)?.marks,
    );
  if (selection instanceof NodeSelection)
    tr.setSelection(NodeSelection.create(tr.doc, selection.from));
  editor.view.dispatch(tr);
  editor.view.focus();
}
const reset = { color: null, sizePt: null, scale: 1, baselineEm: null };
const chain = () => editor.chain().focus();
function mixed(k: "color" | "fontSize", v: string) {
  const blocks = selected();
  const c = chain();
  if (!(editor.state.selection instanceof NodeSelection))
    c.setMark("textStyle", { [k]: v });
  c.command(({ tr }) => {
    for (const { pos, a } of blocks)
      tr.setNodeMarkup(
        pos,
        undefined,
        {
          ...a,
          ...(k === "color"
            ? { color: v }
            : { contextPt: parseFloat(v), sizePt: parseFloat(v), scale: null }),
        },
        tr.doc.nodeAt(pos)?.marks,
      );
    if (editor.state.selection instanceof NodeSelection && blocks.length)
      tr.setSelection(NodeSelection.create(tr.doc, blocks[0].pos));
    return true;
  }).run();
}
function spacing(k: string, v: number) {
  const {
    tr,
    doc,
    selection: { from, to },
  } = editor.state;
  doc.nodesBetween(from, to, (n, pos) => {
    if (n.isTextblock) tr.setNodeMarkup(pos, undefined, { ...n.attrs, [k]: v });
  });
  editor.view.dispatch(tr);
  editor.view.focus();
}
let message = "",
  status = "";
function showStatus(label: string) {
  status = label;
  $("#state").textContent = t(label);
}
function notice(s: string) {
  message = s;
  $("#notice").textContent = t(s);
}
import { fontCoverage, toolbar } from "./ui";
$("header").innerHTML = toolbar(families);
bindUI($("header"));
languagePicker($<HTMLSelectElement>("#language"));
const input = (id: string) => $<HTMLInputElement>("#" + id);
const value = (id: string) => input(id).value;
const set = (id: string, v: unknown) => {
  if (document.activeElement !== input(id)) input(id).value = String(v);
};
const defaults = () =>
  settings.parse({
    paper: "Letter",
    margin: 0.8,
    scale: 2,
    fixed: null,
    ink: "#202725",
    rise: 0,
  });
let prefs = defaults(),
  dirty = false,
  inspect = false;
let recovery = new Recovery();
let pendingBackup = false;
let backupFailed = false;
let draftTimer = 0;
function documentData() {
  return fileSchema.parse({
    version: 1,
    profile,
    name: value("name"),
    font: expected ?? active,
    settings: prefs,
    content: editor.getJSON(),
  });
}
function backup(data?: ReturnType<typeof documentData>) {
  clearTimeout(draftTimer);
  try {
    const file = data ?? documentData();
    const doc = editor.state.doc;
    const preview = doc
      .textBetween(
        0,
        Math.min(doc.content.size, 140),
        " ",
        (n) => n.attrs.raw ?? "",
      )
      .trim();
    recovery.write(file, preview);
    pendingBackup = false;
    backupFailed = false;
    showStatus("Draft saved locally");
    if (message === "Draft unavailable. Download a copy to keep your edits.")
      notice("");
    return true;
  } catch {
    pendingBackup = true;
    backupFailed = true;
    showStatus("Local backup failed");
    notice("Draft unavailable. Download a copy to keep your edits.");
    return false;
  }
}
function flushBackup() {
  if (pendingBackup) backup();
}
function markDirty() {
  dirty = true;
  pendingBackup = true;
  showStatus("Saving locally…");
  clearTimeout(draftTimer);
  draftTimer = window.setTimeout(flushBackup, 600);
}
window.addEventListener("storage", (event) => {
  if (
    recovery.key &&
    (event.key === null || event.key === recovery.key) &&
    event.newValue === null
  ) {
    recovery = new Recovery();
    if (!pendingBackup) {
      backupFailed = true;
      showStatus("Local copy changed in another tab");
    }
  }
});
window.addEventListener("pagehide", flushBackup);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) flushBackup();
});
function clean(label: string) {
  clearTimeout(draftTimer);
  dirty = false;
  pendingBackup = false;
  backupFailed = false;
  showStatus(label);
}
function sync() {
  const blocks = selected(),
    a = blocks[0]?.a;
  const attr = editor.getAttributes(
    editor.isActive("heading") ? "heading" : "paragraph",
  );
  const style = editor.getAttributes("textStyle");
  for (const key of ["bold", "italic", "underline"])
    $("#" + key).setAttribute("aria-pressed", String(editor.isActive(key)));
  for (const key of ["left", "center", "right"])
    $("#" + key).setAttribute(
      "aria-pressed",
      String((attr.textAlign ?? "left") === key),
    );
  set("kind", ["Body", "Heading", "Subheading"][attr.level ?? 0]);
  const pt = parseFloat(style.fontSize) || basePt(attr.level);
  set(
    "size",
    a && editor.state.selection instanceof NodeSelection
      ? (a.sizePt ??
          (a.scale
            ? a.contextPt * a.scale
            : (prefs.fixed ?? a.contextPt * prefs.scale)))
      : pt,
  );
  $(".tools summary svg").innerHTML = $(
    "#" + (attr.textAlign || "left") + " svg",
  ).innerHTML;
  set("color", style.color ?? "#202725");
  set("family", style.fontFamily ?? "Georgia");
  set("leading", attr.leading ?? 1.45);
  set("gap", attr.gap ?? 9);
  set("paper", prefs.paper);
  set("margin", prefs.margin);
  set("blockGap", prefs.blockGap ?? 0.1);
  set("rise", a?.baselineEm ?? prefs.rise);
  set("ink", a?.color ?? prefs.ink);
  $("#scope").textContent = a
    ? language === "es"
      ? "Selección: " + blocks.length
      : blocks.length + " selected"
    : t("Document defaults");
  $<HTMLButtonElement>("#reset").disabled = !a;
  $("#inspect").setAttribute("aria-pressed", String(inspect));
  $("aside").hidden = !inspect;
  document.body.classList.toggle("inspect", inspect);
  $<HTMLButtonElement>("#raw").disabled = blocks.length !== 1;
  $("code").textContent =
    profile +
    " · " +
    (a
      ? blocks
          .map(
            ({ a }) =>
              (scan(a.raw)[0].warning
                ? t("⚠ Unsupported sequence") + " · "
                : "") + scalars(a.raw),
          )
          .join(" / ")
      : t("Select a block. Orange outlines indicate unsupported sequences."));
}
function mayaSetting(k: "ink" | "rise", v: number | string) {
  if (selected().length)
    changeBlocks(k === "ink" ? { color: v } : { baselineEm: v });
  else {
    prefs = settings.parse({ ...prefs, [k]: v });
    layout();
    markDirty();
    sync();
  }
}
function stepSize(delta: number) {
  const next = Math.min(300, Math.max(1, +value("size") + delta));
  mixed("fontSize", next + "pt");
}
const actions: Record<string, () => unknown> = {
  smaller: () => stepSize(-1),
  larger: () => stepSize(1),
  undo: () => chain().undo().run(),
  redo: () => chain().redo().run(),
  bold: () => chain().toggleBold().run(),
  italic: () => chain().toggleItalic().run(),
  underline: () => chain().toggleUnderline().run(),
  clear: () => {
    if (selected().length) changeBlocks(reset);
    chain().unsetAllMarks().clearNodes().run();
  },
  left: () => chain().setTextAlign("left").run(),
  center: () => chain().setTextAlign("center").run(),
  right: () => chain().setTextAlign("right").run(),
  reset: () => changeBlocks(reset),
  ochre: () => mayaSetting("ink", "#863b27"),
  inspect: () => {
    inspect = !inspect;
    sync();
  },
  raw: async () => {
    try {
      await navigator.clipboard.writeText(selected()[0].a.raw);
      notice("Copied exact text.");
    } catch {
      notice("Use the keyboard copy shortcut on the selected block.");
    }
  },
  break: () =>
    chain()
      .insertContent([{ type: "pageBreak" }, { type: "paragraph" }])
      .run(),
  table: () =>
    chain().insertTable({ rows: 3, cols: 2, withHeaderRow: false }).run(),
  row: () => chain().addRowAfter().run(),
  remove: () => chain().deleteTable().run(),
};
const changes: Record<string, (s: string) => void> = {
  family: (s) => chain().setFontFamily(s).run(),
  size: (s) => mixed("fontSize", s + "pt"),
  color: (s) => mixed("color", s),
  kind: (s) =>
    s === "Body"
      ? chain().setParagraph().run()
      : chain()
          .setHeading({ level: s === "Heading" ? 1 : 2 })
          .run(),
  leading: (s) => spacing("leading", +s),
  gap: (s) => spacing("gap", +s),
  ink: (s) => mayaSetting("ink", s),
  rise: (s) => mayaSetting("rise", +s),
  blockGap: (s) => {
    if (+s === 0.1) delete prefs.blockGap;
    else prefs.blockGap = +s;
    layout();
    markDirty();
  },
  margin: (s) => {
    prefs.margin = +s;
    layout();
    markDirty();
  },
  paper: (s) => {
    prefs.paper = s === "A4" ? "A4" : "Letter";
    layout();
    markDirty();
  },
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !document.querySelector("dialog[open]")) {
    document
      .querySelectorAll("details[open]")
      .forEach((d) => d.removeAttribute("open"));
    editor.view.focus();
  }
});
document.addEventListener("click", (e) => {
  const target = e.target as HTMLElement;
  document.querySelectorAll("details[open]").forEach((d) => {
    if (!d.contains(target) || target.closest("button,a"))
      d.removeAttribute("open");
  });
});
$("header").onmousedown = (e) => {
  if ((e.target as Element).closest("button")) e.preventDefault();
};
$("header").onclick = (e) => {
  const button = (e.target as Element).closest("button");
  if ((e.target as Element).closest(".language")) return;
  const id = button?.dataset.command || button?.id;
  if (id) {
    notice("");
    actions[id]?.();
  }
};
$("header").onchange = (e) => {
  const t = e.target as HTMLInputElement;
  if (t.type === "number" && (!t.value || !t.validity.valid)) {
    notice("Enter a value from " + t.min + " to " + t.max);
    t.blur();
    sync();
    return;
  }
  changes[t.id]?.(t.value);
  if (t.type === "number") sync();
};
function title() {
  document.title =
    (value("name").trim() || t("Untitled document")) + " · Pakal Notebook";
}
let automaticName = false;
input("name").oninput = () => {
  automaticName = false;
  title();
  markDirty();
};
input("name").onfocus = () => input("name").select();
document.querySelectorAll("header details").forEach((d) =>
  d.addEventListener("toggle", () => {
    if (!d.hasAttribute("open")) return;
    const menu = d.querySelector("section")!;
    menu.style.left = "0px";
    const box = menu.getBoundingClientRect();
    menu.style.left = Math.min(0, innerWidth - box.right - 10) + "px";
  }),
);

$("header").onkeydown = (e) => {
  const t = e.target as HTMLInputElement;
  if ((t.type === "number" || t.id === "name") && e.key === "Enter") {
    e.preventDefault();
    t.blur();
    editor.view.focus();
  }
};
editor.on("update", markDirty);
editor.on("transaction", sync);
import "./paper.css";
import paperCSS from "./paper.css?raw";
import { lesson, specimen, workshop } from "./samples";
const geometry = document.createElement("style");
document.head.append(geometry);
function layout() {
  const { paper, margin, scale, fixed, ink, rise } = prefs;
  const letter = paper === "Letter";
  geometry.textContent = `@page{size:${paper};margin:${margin}in}
 article,article h1,article h2{${prefs.bodyPt ? "font-size:" + prefs.bodyPt + "pt;" : ""}}
 body{--width:${letter ? "8.5in" : "210mm"};--height:${letter ? "11in" : "297mm"};--margin:${margin}in;--scale:${scale};--ink:${ink};--rise:${rise}em;--block-gap:${prefs.blockGap ?? 0.1}em;${fixed ? "--fixed:" + fixed + "pt;" : ""}}`;
}
type FontRef = { name: string; digest: string };
let active: FontRef | null = null,
  expected: FontRef | null = null,
  loading = 0;
let currentFace: FontFace | undefined;
const filename = "MayaWitten.ttf";
function fontStatus() {
  const missing = expected && expected.digest !== active?.digest;
  $("#font").textContent = active
    ? active.name + " · " + active.digest.slice(0, 8)
    : t("No Maya font");
  $("#font").title = active
    ? (language === "es"
        ? "Fuente cargada · revisa la muestra · SHA-256 "
        : "Loaded · check shaping in the specimen · SHA-256 ") + active.digest
    : "";
  $("#warning").textContent = missing
    ? (language === "es"
        ? "Falta la fuente original "
        : "Missing original font ") +
      expected!.name +
      " (" +
      expected!.digest.slice(0, 8) +
      (language === "es"
        ? "). Vuelve a seleccionarla o carga otra."
        : "). Reselect it or load a replacement.")
    : !active
      ? t("No Maya font. Load a local TTF or OTF.")
      : "";
}
async function loadFont(file?: File) {
  const id = ++loading;
  $("#font").textContent = t("Loading font…");
  try {
    const bytes = file
      ? await file.arrayBuffer()
      : await (await fetch("./" + filename)).arrayBuffer();
    const digest = Array.from(
      new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
      (n) => n.toString(16).padStart(2, "0"),
    ).join("");
    const f = await new FontFace("MayaWitten" + id, bytes).load();
    if (id !== loading) return;
    const previous = currentFace;
    document.fonts.add(f);
    document.body.style.setProperty("--maya", f.family);
    currentFace = f;
    if (previous) document.fonts.delete(previous);
    active = { name: file?.name ?? filename, digest };
    if (file) {
      if (expected?.digest !== digest || expected.name !== file.name)
        markDirty();
      expected = active;
      notice(
        "Loaded " + file.name + ". Check the glyphs visually before printing.",
      );
    }
  } catch {
    if (id === loading)
      notice(
        "Font load failed. " +
          (active ? "Previous font retained." : "Choose a local font."),
      );
  } finally {
    if (id === loading) fontStatus();
  }
}
let ready = loadFont();
function replace(
  name: string,
  content: JSONContent[],
  options = defaults(),
  font: FontRef | null = null,
) {
  const doc = checked(editor.schema, { type: "doc", content });
  flushBackup();
  if (backupFailed) {
    if (
      !confirm(
        t("No current browser backup. Leave without downloading a file?"),
      )
    )
      return false;
  } else if (
    dirty &&
    !confirm(
      t(
        "Your edits are backed up in this browser. Switch documents without downloading a file?",
      ),
    )
  )
    return false;
  recovery = new Recovery();
  const next = EditorState.create({ doc, plugins: editor.state.plugins });
  editor.view.updateState(next);
  automaticName = false;
  input("name").value = name;
  title();
  prefs = options;
  expected = font;
  layout();
  fontStatus();
  sync();
  clean("Ready");
  editor.view.focus();
  return true;
}
const recents = $<HTMLDialogElement>("#recents");
let requestedKey = "";
function recover(key?: string) {
  try {
    const item = key ? readBackup(key) : backups()[0];
    if (!item) {
      notice("No local draft available.");
      return;
    }
    if (item.key === recovery.key) {
      flushBackup();
      if (!backupFailed) notice("This document is already open.");
      return;
    }
    const data = item.data;
    const doc = checked(editor.schema, data.content);
    if (replace(data.name, doc.toJSON().content, data.settings, data.font)) {
      recovery = new Recovery(item.key);
      showStatus("Local copy opened");
    }
  } catch {
    notice("Draft unavailable.");
  }
}
Object.assign(actions, {
  recent: () => {
    flushBackup();
    showRecents(recents, recovery.key, (key) => {
      requestedKey = key;
      actions.reopen();
    });
  },
  closeRecent: () => recents.close(),
  about: () => {
    $("#fontCoverage").textContent = fontCoverage();
    $<HTMLDialogElement>("#aboutDialog").showModal();
  },
  closeAbout: () => $<HTMLDialogElement>("#aboutDialog").close(),
  reopen: () => recover(requestedKey),
  draft: () => recover(),
  new: () => {
    if (
      replace(t("Untitled document"), [{ type: "paragraph" }], {
        ...defaults(),
        bodyPt: 50,
        scale: 1,
      })
    )
      automaticName = true;
  },
  workshop: () =>
    replace(
      language === "es" ? "Escribir con signos" : "Writing with signs",
      workshop(language),
    ),
  lesson: () =>
    replace(
      language === "es" ? "Escritura maya" : "Maya writing",
      lesson(language),
    ),
  specimen: () => replace(t("Type specimen"), specimen(language)),
  load: () => input("ttf").click(),
});
input("ttf").onchange = () => {
  const f = input("ttf").files?.[0];
  if (f) ready = loadFont(f);
  input("ttf").value = "";
};

function download(suffix: string, type: string, data: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = (value("name").trim() || t("Untitled document")) + suffix;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
async function save() {
  await ready;
  const data = documentData();
  checked(editor.schema, data.content);
  const stored = backup(data);
  download(".pakal.json", "application/json", JSON.stringify(data, null, 2));
  if (stored) clean("Backed up locally · Download started");
  else showStatus("Download started · No local backup");
}
async function publish() {
  await ready;
  if (!active) {
    notice("Load a font before exporting HTML.");
    return;
  }
  if (
    expected &&
    expected.digest !== active.digest &&
    !confirm(t("Export with the currently displayed substitute font?"))
  )
    return;
  const out = document.implementation.createHTMLDocument(value("name"));
  const meta = out.createElement("meta");
  meta.setAttribute("charset", "utf-8");
  out.head.prepend(meta);
  const ref = out.createElement("meta");
  ref.name = "maya-font";
  ref.content = active.name + " · SHA-256 " + active.digest + " · " + profile;
  out.head.append(ref);
  const css = out.createElement("style");
  const url = encodeURIComponent(active.name).replaceAll("'", "%27");
  css.textContent =
    paperCSS +
    geometry.textContent +
    `@font-face{font-family:MayaWitten;src:url('./${url}')}body{--maya:MayaWitten}`;
  out.head.append(css);
  const article = out.createElement("article");
  const doc = checked(editor.schema, editor.getJSON());
  article.append(
    DOMSerializer.fromSchema(editor.schema).serializeFragment(doc.content, {
      document: out,
    }),
  );
  article
    .querySelectorAll("[contenteditable]")
    .forEach((e) => e.removeAttribute("contenteditable"));
  const glyphs = article.querySelectorAll(".maya");
  let index = 0;
  eachGlyph(doc, (_, paired) =>
    glyphs[index++].classList.toggle("glyphGap", paired),
  );
  out.body.append(article);
  download(
    ".html",
    "text/html;charset=utf-8",
    "<!doctype html>\n" + out.documentElement.outerHTML,
  );
  notice("Place " + active.name + " in the same folder as the exported HTML.");
}
async function printPage() {
  await ready;
  if (
    (!active || (expected && expected.digest !== active.digest)) &&
    !confirm(t("Original font unavailable. Print with the current rendering?"))
  )
    return;
  await document.fonts.ready;
  await new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(resolve)),
  );
  window.print();
}
function guarded(fn: () => Promise<void>) {
  return () =>
    fn().catch((err) => {
      console.error(err);
      notice("Could not complete command. Your document is still open.");
    });
}
Object.assign(actions, {
  save: guarded(save),
  export: guarded(publish),
  print: guarded(printPage),
  open: () => input("json").click(),
});
input("json").onchange = async () => {
  const f = input("json").files?.[0];
  if (!f) return;
  try {
    const data = fileSchema.parse(JSON.parse(await f.text()));
    const doc = checked(editor.schema, data.content);
    if (replace(data.name, doc.toJSON().content, data.settings, data.font))
      backup(data);
  } catch {
    notice("Invalid or unsupported Pakal file. Current document retained.");
  } finally {
    input("json").value = "";
  }
};
window.addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey) {
    const key = e.key.toLowerCase();
    if (key === "s" || key === "p") {
      e.preventDefault();
      if (!document.querySelector("dialog[open]"))
        actions[key === "s" ? "save" : "print"]();
    }
  }
});
window.addEventListener("beforeunload", (e) => {
  flushBackup();
  if (dirty || backupFailed) {
    e.preventDefault();
    e.returnValue = true;
  }
});
function refreshLanguage() {
  editor.view.dom.setAttribute("aria-label", t("Document"));
  if (automaticName && editor.isEmpty) {
    input("name").value = t("Untitled document");
    title();
  }
  showStatus(status);
  notice(message);
  fontStatus();
  sync();
}
onLanguage(refreshLanguage);
editor.view.dom.setAttribute("aria-label", t("Document"));
install(editor, actions, notice, () => inspect, receive, basePt);
actions.new();
