import { bindUI, onLanguage, t } from "./i18n";
import { signs, logos, encode, label, normalize } from "./codec";
import { controls } from "./study.js";
import type { Composer } from "./composer";
import { scalars } from "./parser";
import "./dock.css";

const button = (action: string, text: string, title = text) =>
  `<button data-action="${action}" title="${title}" aria-label="${title}">${text}</button>`;
const get = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const preview = (raw: string) => `<span class="drawing">${raw}</span>`;
const names: Record<string, string> = {
  hj: "Horizontal join",
  vj: "Vertical join",
  BS: "Begin group",
  ES: "End group",
  cm: "Red mark",
  mh: "Mirror",
};
function controlTitle(id: string) {
  return (
    names[id] ??
    (id[0] === "C"
      ? "Weight " + id[1]
      : id[0] === "d"
        ? "Damage mask " + id.slice(1)
        : (id.startsWith("m") ? "Mirror and rotate " : "Rotate ") +
          id.replace(/\D/g, "") +
          "°")
  );
}
export function dock() {
  document.body.insertAdjacentHTML(
    "beforeend",
    `
 <div id="dock" hidden>
 <div id="grip" role="separator" aria-label="Resize palette"></div>
 <div class="dockTop">
 <div class="group"><strong>Block composer</strong><select id="policy" aria-label="Layout assistance"><option>Assisted</option><option>Explicit</option></select>${button("panel", "×", "Hide palette")}</div>
 <div id="large"></div><div id="parts"></div>
 <div id="problem" role="status"></div><div id="recover"></div>
 <div class="group">${button("apply", "Apply")}${button("cancel", "Cancel")}${button("back", "Undo")}${button("forward", "Redo")}${button("remove", "Delete")}</div>
 <div class="group">${button("add:hj", "_ Side by side", "Horizontal join")}${button("add:vj", "| Stack", "Vertical join")}${button("add:BS", "(", "Begin group")}${button("add:ES", ")", "End group")}</div>
 </div>
 <div id="catalog">
 <div id="choices"></div>
 <div id="arrangements"></div><div id="infoLine"></div>
 <input type="search" id="findSign" spellcheck="false" autocorrect="off" autocapitalize="off" aria-label="Search catalog" placeholder="Reading, number, gloss or control">
 <div id="gridSigns"></div>
 <label>Latin / Maya shortcut <select id="binding" aria-label="Mode shortcut"><option>Ctrl+Shift+Y</option><option>Ctrl+Shift+U</option><option>Ctrl+Shift+L</option></select></label><a href="./keyboard.html" target="_blank" rel="noopener">Keyboard guide ↗</a>
 </div></div>
 <div id="cue" hidden><input id="phonetic" aria-label="Maya phonetic input" autocomplete="off" autocapitalize="off" spellcheck="false" autocorrect="off"></div>
 <dialog id="resolve"><strong>Finish the current Maya block?</strong><p id="explain"></p><div class="group">${button("accept", "Apply")}${button("discard", "Discard")}${button("return", "Return to editing")}</div></dialog>
 <dialog id="bulk"><label>Paste one block as Maya notation<textarea id="source" rows="3" autocapitalize="off" spellcheck="false" autocorrect="off"></textarea></label><div class="group">${button("read", "Preview")}${button("dismiss", "Cancel")}</div></dialog>
 <div id="diagnosis" hidden></div>`,
  );
  for (const id of ["dock", "cue", "resolve", "bulk"]) bindUI(get(id));
  const panel = get("dock"),
    search = get<HTMLInputElement>("findSign"),
    shortcut = get<HTMLSelectElement>("binding");
  const read = (key: string) => {
    try {
      return localStorage.getItem("pakal." + key);
    } catch {
      return null;
    }
  };
  const store = (key: string, v: string) => {
    try {
      localStorage.setItem("pakal." + key, v);
    } catch {}
  };
  const width = (v: number) => {
    const w = Math.max(310, Math.min(520, v));
    document.body.style.setProperty("--dock", w + "px");
    store("width", String(w));
  };
  width(Number(read("width")) || 360);
  shortcut.value = read("binding") || shortcut.value;
  shortcut.onchange = () => store("binding", shortcut.value);
  const grip = get("grip");
  grip.onpointerdown = (e) => grip.setPointerCapture(e.pointerId);
  grip.onpointermove = (e) => {
    if (grip.hasPointerCapture(e.pointerId)) width(innerWidth - e.clientX);
  };
  function grid() {
    const q = normalize(search.value.trim().toLowerCase());
    const lookup = /^t[0-9]+[a-z]*$/.test(q) ? q.replace(/^t0*/, "t") : "";
    const match = (s: string) => s.toLowerCase().includes(q);
    const tiles: string[] = [];
    for (const s of signs.values()) {
      if (
        lookup
          ? [s.number, s.chartNumber].some(
              n => n.toLowerCase().replace(/^t0*/, "t") === lookup,
            )
          : match([s.reading, s.id, s.label, s.number, s.cp.toString(16)].join(" "))
      )
        tiles.push(
          button(
            "add:" + s.id,
            preview(encode([s.id])) +
              s.label +
              (s.number ? "<small>" + s.number + "</small>" : ""),
            s.label,
          ),
        );
    }
    if (q && !lookup)
      for (const { word, id, refs, gloss } of [...logos].sort(
        (a, b) => Number(!!b.id) - Number(!!a.id),
      )) {
        if (!match([word, refs, gloss].join(" "))) continue;
        if (id)
          tiles.push(
            button(
              "add:" + id,
              preview(encode([id])) +
                word +
                "<small>" +
                gloss +
                " · " +
                t("shares") +
                " " +
                id +
                "<br>" +
                refs.split(" ")[0] +
                "</small>",
              word,
            ),
          );
        else
          tiles.push(
            `<div class="reference">${word} ${gloss}<small>${refs} · ${t("No code in this font")}</small></div>`,
          );
      }
    if (q) {
      for (const id of Object.keys(controls)) {
        if (["space", "hj", "vj", "BS", "ES"].includes(id)) continue;
        const title = t(controlTitle(id));
        if (
          q === "controls" ||
          q === "controles" ||
          match(controlTitle(id)) ||
          match(title)
        )
          tiles.push(
            button(
              "add:" + id,
              title + " " + (label(id) !== id ? label(id) : ""),
              title,
            ),
          );
      }
    }
    get("gridSigns").classList.toggle("wide", !!q);
    get("gridSigns").innerHTML = tiles.join("") || t("No matching sign.");
  }
  function resetSearch() {
    search.value = "";
    grid();
    get("gridSigns").scrollTop = 0;
  }
  onLanguage(grid);
  search.oninput = grid;
  grid();
  function show(on: boolean) {
    panel.hidden = !on;
    document.body.classList.toggle("docked", on);
    store("dock", String(on));
    document
      .querySelectorAll("header [data-action=panel]")
      .forEach((b) => b.setAttribute("aria-pressed", String(on)));
  }
  show(read("dock") === "true");
  function draw(c: Composer | undefined, mode: boolean, inspect: boolean) {
    for (const key of ["latin", "maya"])
      get("switches")
        .querySelector("[data-action=" + key + "]")!
        .setAttribute("aria-pressed", String(key === "maya" ? mode : !mode));
    get("large").textContent = c?.raw ?? "";
    get("dock").querySelector<HTMLButtonElement>(
      "[data-action=apply]",
    )!.disabled = !c?.valid;
    get("dock").querySelector<HTMLButtonElement>(
      "[data-action=forward]",
    )!.disabled = !c?.future.length;
    get("dock").querySelector<HTMLButtonElement>(
      "[data-action=back]",
    )!.disabled = !c?.dirty || !!c.locked;

    get("parts").innerHTML =
      c?.step.tokens.map((k, i) => button("part:" + i, label(k), k)).join("") ||
      t("Type a reading or choose a sign");
    get("parts")
      .querySelectorAll("button")
      .forEach((b, i) =>
        b.setAttribute("aria-pressed", String(i === c?.step.active)),
      );
    get("problem").textContent =
      t(c?.issue ?? "") ||
      (c?.step.active != null && c.step.active >= 0
        ? t("Choose a replacement or select again to append.")
        : "");
    get("infoLine").innerHTML = c?.step.source
      ? t("Layout pinned") +
        " · " +
        button("compose", t("Recompose"), t("Unlock layout"))
      : c && c.options.length > 1
        ? t("Choose a layout · ↑ ↓ then Enter")
        : c?.original
          ? t("Reconstructed from Unicode")
          : "";
    get("recover").innerHTML = c?.locked
      ? button("copydraft", t("Copy original"))
      : c?.pending
        ? button("literal", t("Keep pending text as Latin"))
        : "";
    get("choices").innerHTML =
      c && c.candidates.length > 1
        ? c.candidates
            .map((id, i) =>
              button(
                "candidate:" + id,
                preview(encode([id])) + "#" + (i + 1) + " " + label(id),
              ),
            )
            .join("")
        : "";
    get("arrangements").innerHTML =
      c && c.options.length > 1
        ? c.options
            .map((o, i) =>
              button(
                "layout:" + i,
                preview(o.raw) + t(o.name ?? ""),
                t(o.name ?? o.tree),
              ),
            )
            .join("")
        : "";
    get("arrangements").classList.toggle("pairs", !!c?.winner?.name);
    get("arrangements")
      .querySelector("button")
      ?.setAttribute("aria-pressed", "true");
    get("diagnosis").hidden = !inspect || !c;
    if (c)
      get("diagnosis").textContent = [
        c.original ? t("Reconstructed from Unicode") : t("Entered"),
        c.notation + c.pending,
        "IDs · " + c.step.tokens.join(" "),
        c.winner?.tree,
        c.step.source ? t("Pinned") : t(c.winner?.reason ?? ""),
        t("Resolved") + " · " + (c.winner?.tokens.join(" ") ?? ""),
        scalars(c.raw),
        t(c.issue),
      ]
        .filter(Boolean)
        .join("  ·  ");
  }
  return { get, draw, show, panel, shortcut, resetSearch, search };
}
