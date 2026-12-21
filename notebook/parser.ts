import { analyze } from "./study.js";
import { decode, ids } from "./codec.ts";
export const profile = "witten-study-r4-v5";
export const scalars = (s: string) =>
  Array.from(
    s,
    (c) => "U+" + c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0"),
  ).join(" ");
export function scan(text: string) {
  const parts: { raw: string; maya: boolean; warning?: boolean }[] = [];
  let run = "",
    latin = "";
  function flush() {
    if (!run) return;
    const chars = Array.from(run);
    try {
      const { blocks, pending, open } = analyze(decode(run));
      if (pending || open) throw Error();
      let i = 0;
      for (const block of blocks)
        parts.push({
          maya: true,
          raw: chars.slice(i, (i += block.ids.length)).join(""),
        });
    } catch {
      parts.push({ maya: true, raw: run, warning: true });
    }
    run = "";
  }
  for (const c of text) {
    const cp = c.codePointAt(0)!;
    if (
      (cp !== 32 && ids.has(cp)) ||
      (cp >= 0x15500 && cp <= 0x1570f) ||
      (cp >= 0xe000 && cp <= 0xe100)
    ) {
      if (latin) parts.push({ raw: latin, maya: false });
      latin = "";
      run += c;
    } else {
      flush();
      latin += c;
    }
  }
  flush();
  if (latin) parts.push({ raw: latin, maya: false });
  return parts;
}
