import { onLanguage, t } from "./i18n";
import { Extension, type Editor } from "@tiptap/core";
import {
  Plugin,
  NodeSelection,
  TextSelection,
  type Selection,
} from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { closeHistory } from "@tiptap/pm/history";
import { DOMSerializer, type Node as PMNode } from "@tiptap/pm/model";
import { Composer } from "./composer";
import { dock } from "./dock";
import { label, prefix, normalize } from "./codec";

let locked = false;
let decorations = DecorationSet.empty;
// Freeze the target while composing. Selection-only transactions are harmless.
// A document switch must first resolve the draft, and commit checks identity again.
export const DraftLayer = Extension.create({
  name: "draftLayer",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        filterTransaction: (tr) => !locked || !tr.docChanged,
        props: { decorations: () => decorations },
      }),
    ];
  },
});
export function install(
  editor: Editor,
  actions: Record<string, () => unknown>,
  notice: (s: string) => void,
  inspect: () => boolean,
  receive: (e: ClipboardEvent) => boolean,
  basePt: (level?: number) => number,
) {
  const { get, draw, show, panel, shortcut, resetSearch, search } = dock();
  const field = get<HTMLInputElement>("phonetic"),
    policy = get<HTMLSelectElement>("policy"),
    cue = get("cue");
  const modal = get<HTMLDialogElement>("resolve"),
    bulk = get<HTMLDialogElement>("bulk");
  let mode = false,
    once = false,
    ime = false,
    choice = false;
  let c: Composer | undefined,
    anchor: Selection,
    doc: PMNode,
    old: PMNode | undefined;
  let pick = -1;
  let resume: (() => void) | undefined;
  let context = 14;
  let marks: readonly import("@tiptap/pm/model").Mark[] = [];
  const view = editor.view;
  const focus = () =>
    mode ? field.focus({ preventScroll: true }) : view.focus();
  function position() {
    const top = document
      .querySelector("header")!
      .getBoundingClientRect().bottom;
    document.body.style.setProperty("--top", Math.max(0, top) + "px");
    if (!mode) return;
    const rect =
      document.querySelector(".live")?.getBoundingClientRect() ??
      view.coordsAtPos((c ? anchor : editor.state.selection).from);
    cue.style.left = Math.max(0, Math.min(innerWidth - 4, rect.right)) + "px";
    cue.style.top =
      Math.max(0, Math.min(innerHeight - (rect.bottom - rect.top), rect.top)) +
      "px";
    field.style.height = Math.max(18, rect.bottom - rect.top) + "px";
  }
  window.addEventListener("scroll", position, true);
  window.addEventListener("resize", position);
  const observer = new ResizeObserver(() => requestAnimationFrame(position));
  observer.observe(document.querySelector("header")!);
  observer.observe(panel);
  function bringIntoView() {
    if (!mode) return;
    const box =
      document.querySelector(".live")?.getBoundingClientRect() ??
      view.coordsAtPos((c ? anchor : editor.state.selection).from);
    const bottom =
      panel.hidden || innerWidth >= 1080
        ? innerHeight
        : panel.getBoundingClientRect().top;
    const top = Math.max(
      0,
      document.querySelector("header")!.getBoundingClientRect().bottom,
    );
    if (box.bottom > bottom - 47) window.scrollBy(0, box.bottom - bottom + 55);
    else if (box.top < top + 8) window.scrollBy(0, box.top - top - 14);
    const main = document.querySelector("main")!,
      right = main.getBoundingClientRect().right;
    if (box.right > right - 15) main.scrollLeft += box.right - right + 24;
    if (box.left < 8) main.scrollLeft += box.left - 15;
    position();
  }
  function attrs(raw: string) {
    const contextPt = context;
    return old ? { ...old.attrs, raw } : { raw, contextPt, scale: 1 };
  }
  function render() {
    draw(c, mode, inspect());
    if (pick > 0)
      get("arrangements")
        .querySelector("button")
        ?.setAttribute("aria-pressed", "false");
    if (pick >= 0 && c?.options[pick])
      get("arrangements")
        .querySelectorAll("button")
        [pick]?.setAttribute("aria-pressed", "true");
    cue.hidden = !mode;
    get("hint").textContent = c
      ? c.pending
        ? ""
        : t(c.issue) ||
          [
            c.step.active >= 0
              ? t("Replace") + " " + label(c.step.tokens[c.step.active])
              : "",
            choice ? "Tab · " + c.candidates.map(label).join(" / ") : "",
          ]
            .filter(Boolean)
            .join(" · ")
      : "";
    const dec: Decoration[] = [];
    if (c && doc === editor.state.doc) {
      const { from, to } = anchor;
      if (!anchor.empty)
        dec.push(
          old
            ? Decoration.node(from, to, { class: "replaced" })
            : Decoration.inline(from, to, { class: "replaced" }),
        );
      const n = editor.schema.nodes.mayaBlock.create(
        attrs(c.options[pick]?.raw ?? c.raw),
      );
      const el = DOMSerializer.fromSchema(editor.schema).serializeNode(
        n,
      ) as HTMLElement;
      el.className = "live";
      if (anchor.$to.nodeAfter?.type.name === "mayaBlock")
        el.classList.add("glyphGap");
      if (
        anchor.$from.nodeBefore?.type.name === "mayaBlock" &&
        anchor.$from.nodeAfter?.type.name !== "mayaBlock"
      )
        dec.push(Decoration.node(from - 1, from, { class: "glyphGap" }));
      // Keep the shaped run intact. Only the draft gets a Latin suffix.
      if (c.pending) {
        const letters = document.createElement("span");
        letters.className = "pendingLetters";
        letters.textContent = c.pending;
        letters.style.fontFamily =
          marks.find((m) => m.type.name === "textStyle")?.attrs.fontFamily ||
          "Georgia, serif";
        if (!prefix.has(normalize(c.pending))) {
          letters.classList.add("unrecognized");
          letters.title = t(c.issue);
        }
        el.append(letters);
      }
      dec.push(
        Decoration.widget(from, el, { side: -1, ignoreSelection: true }),
      );
    }
    decorations = DecorationSet.create(editor.state.doc, dec);
    view.dispatch(editor.state.tr.setMeta("addToHistory", false));
    bringIntoView();
  }
  function begin(edit = false) {
    if (c) return true;
    anchor = editor.state.selection;
    doc = editor.state.doc;
    old =
      anchor instanceof NodeSelection && anchor.node.type.name === "mayaBlock"
        ? anchor.node
        : undefined;
    if (edit && !old) {
      notice("Select one Maya block to edit.");
      return false;
    }
    if (
      !old &&
      (!anchor.$from.parent.isTextblock || !anchor.$from.sameParent(anchor.$to))
    ) {
      notice("Place the caret or select text within one paragraph.");
      return false;
    }
    c = new Composer(edit ? old!.attrs.raw : "");
    c.explicit = policy.value === "Explicit";
    marks = old?.marks ?? editor.state.storedMarks ?? anchor.$from.marks();
    context =
      parseFloat(
        marks.find((m) => m.type.name === "textStyle")?.attrs.fontSize,
      ) || basePt(anchor.$from.parent.attrs.level);
    locked = true;
    return true;
  }
  function finish(apply: boolean, stay = false) {
    if (c) {
      if (apply && pick >= 0) c.pin(pick);
      if (doc !== editor.state.doc && apply) {
        notice("Target changed. Copy the draft before canceling.");
        return false;
      }
      if (apply && c.dirty && !c.valid) {
        render();
        focus();
        return false;
      }
      const raw = c.raw;
      const tr = editor.state.tr;
      if (doc === editor.state.doc) tr.setSelection(anchor);
      if (apply && raw && raw !== old?.attrs.raw) {
        const node = editor.schema.nodes.mayaBlock.create(
          attrs(raw),
          null,
          marks,
        );
        closeHistory(tr).replaceSelectionWith(node, false);
        tr.setSelection(TextSelection.create(tr.doc, anchor.from + 1));
        tr.ensureMarks(marks);
      }
      locked = false;
      c = undefined;
      old = undefined;
      decorations = DecorationSet.empty;
      view.dispatch(tr);
      view.dispatch(closeHistory(editor.state.tr));
    }
    pick = -1;
    choice = false;
    mode = stay;
    once = false;
    field.value = "";
    // Reset Chromium’s native text target after the editor selection moves.
    if (mode) field.blur();
    render();
    focus();
    return true;
  }
  function resolve(next: () => void) {
    if (!c?.dirty) {
      if (mode) finish(false);
      next();
      return;
    }
    resume = next;
    get("explain").textContent = t(c.issue) || c.notation;
    modal.querySelector<HTMLButtonElement>("[data-action=accept]")!.disabled =
      !c.valid;
    modal.showModal();
  }
  for (const key of [
    "new",
    "open",
    "draft",
    "reopen",
    "workshop",
    "lesson",
    "specimen",
    "save",
    "print",
    "export",
  ]) {
    const run = actions[key];
    actions[key] = () => resolve(run);
  }
  for (const key of ["undo", "redo"]) {
    const run = actions[key];
    actions[key] = () => (c ? act(key === "undo" ? "back" : "forward") : run());
  }
  function start(edit = false) {
    if (edit && !begin(true)) return;
    once = !mode;
    mode = true;
    if (edit) show(true);
    render();
    focus();
  }
  function picker() {
    show(true);
    resetSearch();
    render();
    search.focus();
    search.select();
    search.scrollIntoView({ block: "nearest" });
  }
  function typed(text: string) {
    if (!begin()) return;
    pick = -1;
    c!.type(text);
    choice = c!.candidates.length > 1 && !c!.pending;
    render();
  }
  function act(action: string) {
    const [cmd, arg] = action.split(":");
    if (cmd === "panel") {
      show(!!panel.hidden);
      render();
      focus();
      requestAnimationFrame(bringIntoView);
      return;
    }
    if (cmd === "latin") {
      finish(true);
      return;
    }
    if (cmd === "insert") {
      show(true);
      start();
      return;
    }
    if (cmd === "maya") {
      mode = true;
      once = false;
      render();
      focus();
      return;
    }
    if (cmd === "edit") {
      if (!c) start(true);
      else focus();
      return;
    }
    if (cmd === "notation") {
      if (c?.locked) {
        notice("Cancel the read-only block before entering notation.");
        return;
      }
      bulk.showModal();
      get("source").focus();
      return;
    }
    if (cmd === "dismiss") {
      bulk.close();
      focus();
      return;
    }
    if (cmd === "read") {
      bulk.close();
      if (!mode) start();
      const source = get<HTMLTextAreaElement>("source");
      typed(source.value);
      source.value = "";
      focus();
      return;
    }
    if (["accept", "discard", "return"].includes(cmd)) {
      modal.close();
      const run = resume;
      resume = undefined;
      if (cmd !== "return" && finish(cmd === "accept")) run?.();
      else focus();
      return;
    }
    if (cmd === "copydraft" && c) {
      navigator.clipboard
        .writeText(c.raw)
        .then(() => notice("Copied original."))
        .catch(() => notice("Cancel and copy the selected block."));
      return;
    }
    if (cmd === "literal" && c?.pending) {
      const literal = c.pending;
      if (c.step.tokens.length && !c.winner) {
        notice("Correct the unfinished block first.");
        return;
      }
      c.pending = "";
      if (finish(!!c.step.tokens.length)) {
        view.dispatch(closeHistory(editor.state.tr).insertText(literal));
      }
      return;
    }
    if (cmd === "apply" || cmd === "cancel") {
      finish(cmd === "apply", !once && mode);
      return;
    }
    if (cmd === "space") {
      const stay = mode && !once;
      if (finish(true, stay)) {
        view.dispatch(closeHistory(editor.state.tr).insertText(" "));
        position();
      }
      return;
    }
    if (!mode && !["add"].includes(cmd)) return;
    if (!mode) start();
    if (!begin() || !c) return;
    choice = false;
    pick = -1;
    if (cmd === "add") {
      if (!c.insert(arg))
        notice("Finish or erase pending input before choosing a sign.");
      choice = c.candidates.length > 1;
    }
    if (cmd === "candidate") c.choose(arg);
    if (cmd === "layout") c.pin(+arg);
    if (cmd === "compose") c.recompose();
    if (cmd === "part") c.select(c.step.active === +arg ? -1 : +arg);
    if (cmd === "remove") c.remove();
    if (cmd === "back") c.back();
    if (cmd === "forward") c.redo();
    render();
    focus();
  }
  document.addEventListener("click", (e) => {
    const action = (e.target as Element).closest<HTMLElement>("[data-action]")
      ?.dataset.action;
    if (action) act(action);
  });
  policy.onchange = () => {
    if (c) {
      c.explicit = policy.value === "Explicit";
      c.evaluate();
    }
    render();
    focus();
  };
  search.onkeydown = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      focus();
    }
    if (e.key === "Enter") {
      const b = get("gridSigns").querySelector("button");
      if (b) act(b.dataset.action!);
    }
  };
  modal.oncancel = () => {
    resume = undefined;
    setTimeout(focus);
  };
  bulk.oncancel = () => setTimeout(focus);
  document.addEventListener(
    "keydown",
    (e) => {
      if (modal.open || bulk.open || e.isComposing) return;
      const inside = view.dom.contains(e.target as Node);
      if (
        (inside || e.target === field || e.target === document.body) &&
        e.ctrlKey &&
        e.shiftKey &&
        !e.altKey &&
        !e.metaKey &&
        e.key.toUpperCase() === shortcut.value.at(-1)
      ) {
        e.preventDefault();
        act(mode ? "latin" : "maya");
        return;
      }
      if (
        inside &&
        !mode &&
        e.key === "Enter" &&
        editor.state.selection instanceof NodeSelection &&
        editor.state.selection.node.type.name === "mayaBlock"
      ) {
        e.preventDefault();
        e.stopPropagation();
        start(true);
        return;
      }
      if (!mode || (!inside && e.target !== field)) return;
      if (ime || e.key === "Dead" || e.getModifierState("AltGraph")) return;
      const key = e.key;
      if ((e.metaKey || e.ctrlKey) && !e.altKey) {
        if (["z", "y"].includes(key.toLowerCase())) {
          e.preventDefault();
          e.stopPropagation();
          actions[e.shiftKey || key.toLowerCase() === "y" ? "redo" : "undo"]();
          focus();
        }
        return;
      }
      if (e.altKey) return;
      if (key === "Tab" && !choice) return;
      if (
        (key === "ArrowUp" || key === "ArrowDown") &&
        c &&
        c.options.length > 1
      ) {
        e.preventDefault();
        e.stopPropagation();
        const n = c.options.length;
        pick = (Math.max(0, pick) + n + (key === "ArrowDown" ? 1 : -1)) % n;
        render();
        get("hint").textContent =
          t(c.options[pick].name ?? c.options[pick].tree) +
          " · " +
          t("Enter to pin");
        return;
      }
      if (key === "Enter" && pick >= 0 && c) {
        e.preventDefault();
        e.stopPropagation();
        c.pin(pick);
        pick = -1;
        render();
        return;
      }
      if (
        ![
          "Backspace",
          "Escape",
          "Enter",
          " ",
          "Tab",
          "ArrowLeft",
          "ArrowRight",
          "?",
          "Delete",
        ].includes(key)
      )
        return;
      e.preventDefault();
      e.stopPropagation();
      if (key === "?") {
        picker();
        return;
      }
      if (key === "Escape") {
        if (choice || pick >= 0) {
          choice = false;
          pick = -1;
          render();
        } else finish(false);
        return;
      }
      if (key === " " && e.shiftKey) {
        if (!e.repeat) act("space");
        return;
      }
      if (key === "Enter" || key === " ") {
        if (c?.dirty) finish(true, !once);
        else if (key === "Enter" && !e.repeat) {
          finish(false, true);
          editor.commands.splitBlock();
          bringIntoView();
        }
        return;
      }
      if (key === "Tab" && c) {
        const ids = c.candidates;
        const i = ids.indexOf(
          c.step.tokens[
            c.step.active >= 0
              ? c.step.active
              : (c.step.last ?? c.step.tokens.length - 1)
          ],
        );
        c.choose(ids[(i + ids.length + (e.shiftKey ? -1 : 1)) % ids.length]);
      } else if (key === "Backspace" || key === "Delete") {
        if (!c) return;
        if (key === "Delete") c.remove();
        else c.back();
        choice = false;
      } else if (c) {
        c.move(key === "ArrowLeft" ? -1 : 1);
        choice = c.candidates.length > 1;
      }
      pick = -1;
      render();
      focus();
    },
    true,
  );
  function drain() {
    if (ime || !field.value) return;
    const text = field.value;
    field.value = "";
    if (text === "?") picker();
    else typed(text);
  }
  field.oninput = drain;
  field.onkeydown = (e) => {
    if (e.key === "Enter" && ime) e.stopPropagation();
  };
  field.addEventListener("compositionstart", () => {
    ime = true;
    field.classList.add("composing");
  });
  field.addEventListener("compositionend", () => {
    ime = false;
    field.classList.remove("composing");
    queueMicrotask(drain);
  });
  field.onpaste = (e) => {
    e.preventDefault();
    if (c?.dirty) {
      const data = new DataTransfer();
      for (const type of e.clipboardData?.types ?? [])
        data.setData(type, e.clipboardData!.getData(type));
      resolve(() =>
        receive(new ClipboardEvent("paste", { clipboardData: data })),
      );
    } else {
      finish(false);
      receive(e);
    }
  };
  view.dom.addEventListener("dblclick", (e) => {
    if (c) return;
    const target = (e.target as Element).closest(".maya");
    if (!target) return;
    e.preventDefault();
    const pos = view.posAtDOM(
      target.parentNode!,
      Array.prototype.indexOf.call(target.parentNode!.childNodes, target),
    );
    if (editor.state.doc.nodeAt(pos)?.type.name === "mayaBlock") {
      view.dispatch(
        editor.state.tr.setSelection(
          NodeSelection.create(editor.state.doc, pos),
        ),
      );
      start(true);
    }
  });
  view.dom.addEventListener("click", () => {
    if (mode)
      setTimeout(() => {
        if (mode) {
          focus();
          bringIntoView();
        }
      });
  });
  view.dom.addEventListener(
    "beforeinput",
    (e) => {
      if (!mode || e.isComposing) return;
      if (e.inputType === "insertText" && e.data) {
        e.preventDefault();
        typed(e.data);
        focus();
      }
    },
    true,
  );
  window.addEventListener("beforeunload", (e) => {
    if (c?.dirty) {
      e.preventDefault();
      e.returnValue = true;
    }
  });
  // Never let a paste into the editor DOM bypass the outstanding draft.
  view.dom.addEventListener(
    "paste",
    (e) => {
      if (c) {
        e.stopImmediatePropagation();
        field.onpaste?.call(field, e);
      }
    },
    true,
  );
  const inspectAction = actions.inspect;
  actions.inspect = () => {
    inspectAction();
    render();
    if (mode) focus();
  };
  position();
  onLanguage(() => {
    render();
    if (document.activeElement === get("language") || mode) focus();
  });
  draw(undefined, false, false);
}
