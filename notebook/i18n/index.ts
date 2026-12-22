import { es } from "./es";
type Language = "en" | "es";
const key = "pakal.language";
function preferred(): Language {
  for (const tag of navigator.languages?.length
    ? navigator.languages
    : [navigator.language]) {
    const code = tag.toLowerCase().split("-")[0];
    if (code === "es" || code === "en") return code;
  }
  return "en";
}
function read(): Language | "auto" {
  try {
    const v = localStorage.getItem(key);
    if (v === "en" || v === "es") return v;
  } catch {}
  return "auto";
}
let choice = read();
export let language: Language = choice === "auto" ? preferred() : choice;
export function t(source: string): string {
  if (language === "en") return source;
  if (Object.hasOwn(es, source)) return es[source];
  const reason = source.match(/^(.+) · (assisted|alternative)$/);
  if (reason) return t(reason[1]) + " · " + t(reason[2]);
  return source
    .replace(/^App quadrat /, "Bloque de la aplicación ")
    .replace(/^Experimental fit · /, "Ajuste experimental · ")
    .replace(/ · minimum side (.+) units$/, " · lado mínimo de $1 unidades")
    .replace(/^Finish /, "Completa ")
    .replace(
      /^Unrecognized or unavailable input /,
      "Entrada desconocida o no disponible ",
    )
    .replace(
      /^This font has no (.+) control. Backspace to correct.$/,
      "Esta fuente no incluye el control $1. Usa Retroceso para corregir.",
    )
    .replace(/^Add _ or \| before token /, "Añade _ o | antes del elemento ")
    .replace(/^Weight /, "Peso ")
    .replace(/^Damage mask /, "Máscara de daño ")
    .replace(/^Mirror and rotate /, "Reflejar y girar ")
    .replace(/^Rotate /, "Girar ")
    .replace(
      /^Enter a value from (.+) to (.+)$/,
      "Introduce un valor entre $1 y $2",
    )
    .replace(
      /^Place (.+) in the same folder as the exported HTML\.$/,
      "Coloca $1 en la misma carpeta que el HTML exportado.",
    )
    .replace(
      /^Loaded (.+)\. Check the glyphs visually before printing\.$/,
      "Se cargó $1. Revisa los glifos antes de imprimir.",
    );
}
const listeners: Array<() => void> = [];
export function onLanguage(fn: () => void) {
  listeners.push(fn);
}
// Bind static UI once, before dynamic content is inserted. Preserve controls and focus.
export function bindUI(root: Element) {
  const updates: Array<() => void> = [];
  for (const el of [root, ...root.querySelectorAll("*")]) {
    if (el instanceof HTMLOptionElement && !el.hasAttribute("value"))
      el.value = el.text;
    for (const attr of ["title", "aria-label", "placeholder"]) {
      const src = el.getAttribute(attr);
      if (src && Object.hasOwn(es, src))
        updates.push(() => el.setAttribute(attr, t(src)));
    }
    for (const child of el.childNodes) {
      if (child.nodeType !== Node.TEXT_NODE) continue;
      const src = child.textContent!,
        msg = src.trim();
      if (Object.hasOwn(es, msg))
        updates.push(() => (child.textContent = src.replace(msg, t(msg))));
    }
    if (el instanceof HTMLAnchorElement && el.getAttribute("href") === "./keyboard.html")
      updates.push(
        () =>
          (el.href =
            language === "es" ? "./keyboard-es.html" : "./keyboard.html"),
      );
  }
  const update = () => updates.forEach((fn) => fn());
  onLanguage(update);
  update();
}
export function languagePicker(select: HTMLSelectElement) {
  function update() {
    language = choice === "auto" ? preferred() : choice;
    document.documentElement.lang = language;
    select.value = choice;
    select.setAttribute(
      "aria-label",
      language === "es" ? "Idioma de la interfaz" : "Interface language",
    );
    select.options[0].textContent =
      (language === "es" ? "Automático" : "Automatic") +
      " (" +
      (preferred() === "es" ? "Español" : "English") +
      ")";
    select.parentElement!.querySelector("span")!.textContent =
      language === "es" ? "Español" : "English";
  }
  update();
  select.onchange = () => {
    choice =
      select.value === "en" || select.value === "es" ? select.value : "auto";
    try {
      localStorage.setItem(key, choice);
    } catch {}
    update();
    listeners.forEach((fn) => fn());
  };
  window.addEventListener("languagechange", () => {
    update();
    if (choice === "auto") listeners.forEach((fn) => fn());
  });
}
