import { fileSchema } from "./validation";
import { t, language } from "./i18n";

const legacy = "pakal.draft.v1";
const prefix = "pakal.recovery.v1.";
type Data = ReturnType<typeof fileSchema.parse>;
export type Backup = { key: string; time: number; data: Data; preview: string };

// Each snapshot has a unique key. When two tabs resume the same
// snapshot, each writes its own copy before retiring the shared snapshot.
export function readBackup(key: string): Backup | null {
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  try {
    const item = JSON.parse(raw);
    if (key === legacy)
      return { key, time: 0, data: fileSchema.parse(item), preview: "" };
    if (
      !Number.isFinite(new Date(item.time).getTime()) ||
      !Number.isSafeInteger(item.time) ||
      typeof item.preview !== "string"
    )
      return null;
    return {
      key,
      time: item.time,
      data: fileSchema.parse(item.data),
      preview: item.preview,
    };
  } catch {
    return null;
  }
}
export function backups() {
  const list: Backup[] = [];
  for (const key of Object.keys(localStorage)) {
    if (key !== legacy && !key.startsWith(prefix)) continue;
    const item = readBackup(key);
    if (item) list.push(item);
  }
  return list.sort((a, b) => b.time - a.time);
}

export class Recovery {
  constructor(public key = "") {}
  write(data: Data, preview: string) {
    const key = prefix + crypto.randomUUID();
    const record = { time: Date.now(), data, preview: preview.slice(0, 120) };
    localStorage.setItem(key, JSON.stringify(record));
    const old = this.key;
    this.key = key;
    if (old && old !== legacy) localStorage.removeItem(old);
  }
}

export function showRecents(
  dialog: HTMLDialogElement,
  current: string,
  open: (key: string) => void,
) {
  const list = dialog.querySelector("#recentList")!;
  const format = new Intl.DateTimeFormat(language, {
    dateStyle: "medium",
    timeStyle: "short",
  });
  function render() {
    list.replaceChildren();
    let items;
    try {
      items = backups();
    } catch {
      list.textContent = t("Browser storage unavailable.");
      return;
    }
    if (!items.length) list.textContent = t("No local draft available.");
    for (const item of items) {
      const row = document.createElement("div");
      const button = document.createElement("button");
      const name = document.createElement("strong");
      const detail = document.createElement("small");
      const title = item.data.name.trim() || t("Untitled document");
      name.textContent = title;
      detail.textContent =
        (item.time ? format.format(item.time) : t("Earlier draft")) +
        (item.key === current ? " · " + t("Current document") : "");
      button.append(name, detail);
      if (item.preview) {
        const preview = document.createElement("span");
        preview.textContent = item.preview;
        button.append(preview);
      }
      button.disabled = item.key === current;
      button.onclick = () => {
        dialog.close();
        open(item.key);
      };
      row.append(button);
      if (item.key !== current) {
        const remove = document.createElement("button");
        remove.textContent = t("Remove");
        remove.setAttribute("aria-label", t("Remove") + " " + title);
        remove.onclick = () => {
          try {
            if (
              !confirm(
                t(
                  "Remove this browser copy? Downloaded files are unaffected.",
                ) +
                  "\n\n" +
                  title,
              )
            )
              return;
            localStorage.removeItem(item.key);
            render();
          } catch {
            list.textContent = t("Browser storage unavailable.");
          }
        };
        row.append(remove);
      }
      list.append(row);
    }
  }
  render();
  const refresh = (e: StorageEvent) => {
    if (!e.key || e.key.startsWith(prefix) || e.key === legacy) render();
  };
  window.addEventListener("storage", refresh);
  dialog.addEventListener(
    "close",
    () => window.removeEventListener("storage", refresh),
    { once: true },
  );
  dialog.showModal();
}
