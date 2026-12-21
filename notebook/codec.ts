import { records, controls, analyze } from "./study.js";
import catalog from "./catalog.json" with { type: "json" };
export const signs = new Map(records.map((s) => [s.id, s]));
export const codes = new Map([
  ...records.map((s) => [s.id, s.cp] as const),
  ...Object.entries(controls),
]);
export const ids = new Map([...codes].map(([id, n]) => [n, id]));
export function decode(raw: string) {
  return Array.from(raw, (c) => ids.get(c.codePointAt(0)!) ?? "unknown");
}
export function encode(tokens: string[]) {
  return tokens
    .map((k) => {
      const cp = codes.get(k);
      if (cp == null) throw Error("Unknown " + k);
      return String.fromCodePoint(cp);
    })
    .join("");
}
export const readings = new Map<string, string[]>();
for (const s of records)
  readings.set(s.reading, [...(readings.get(s.reading) ?? []), s.id]);
export const logos = Object.entries(catalog.lookup).map(([word, refs]) => {
  const id = (refs as { id?: string }[]).find((r) => r.id)?.id;
  if (id) readings.set(word, [id]);
  const gloss =
    (
      { TUUN: "stone · piedra", AJAW: "lord · señor" } as Record<string, string>
    )[word] ?? "";
  return { word, id, gloss, refs: refs.map((r) => r.name).join(" ") };
});
export const symbols: Record<string, string> = {
  hj: "_",
  vj: "|",
  BS: "(",
  ES: ")",
  C1: ":1",
  C2: ":2",
  C3: ":3",
  r90: "/1",
  r180: "/2",
  r270: "/3",
  mh: "/m",
};
export const label = (k: string) => signs.get(k)?.label ?? symbols[k] ?? k;
export const bindings = new Map([
  ...Object.entries(symbols).map(([id, key]) => [key, id] as const),
  ...Array.from(
    { length: 3 },
    (_, i) => ["#" + (i + 1), "#" + (i + 1)] as const,
  ),
]);
export const prefix = new Set(
  [...readings.keys(), ...bindings.keys()].flatMap((key) =>
    Array.from(key, (_, i) => key.slice(0, i + 1)),
  ),
);
export const normalize = (s: string) => s.replace(/[‘’ʼ]/g, "'");
export type Tree = {
  parts?: Tree[];
  caption: string;
  ids: string[];
  boxes: number[][];
  signs: { id: string }[];
};
export function describe(n: Tree): string {
  if (!n.parts) return n.ids[0];
  if (n.caption.startsWith("Group")) return describe(n.parts[0]);
  return (
    (n.caption.startsWith("Stack") ? "V" : "H") +
    "(" +
    n.parts.map(describe).join(",") +
    ")"
  );
}
export function parseOne(tokens: string[]): Tree {
  if (!tokens.length || tokens.some((k) => !codes.has(k)))
    throw Error("Unknown or empty sequence");
  const { blocks, open, pending } = analyze(tokens);
  if (
    pending ||
    open ||
    blocks.length !== 1 ||
    blocks[0].ids.join(" ") !== tokens.join(" ")
  )
    throw Error(
      open ? "Close the open group." : "Complete the join or add a sign.",
    );
  return blocks[0];
}
