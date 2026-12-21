import type { JSONContent } from "@tiptap/core";
import { records, controls } from "./study.js";
const codes = new Map(records.map((s) => [s.id, s.cp]));
const balama = String.fromCodePoint(
  codes.get("ba")!,
  controls.hj,
  codes.get("la")!,
  controls.vj,
  codes.get("ma")!,
);
const text = (text: string) => ({ type: "text", text });
const block = (attrs = {}) => ({
  type: "mayaBlock",
  attrs: { raw: balama, ...attrs },
});
const line = (content: JSONContent[], attrs = {}) => ({
  type: "paragraph",
  attrs,
  content,
});
const title = (s: string, level = 1) => ({
  type: "heading",
  attrs: { level },
  content: [text(s)],
});
const center = { textAlign: "center" };
const display = line([block({ sizePt: 60 })], center);
export const lesson = (lang: string) => [
  title(lang === "es" ? "Escritura maya" : "Maya writing"),
  line([
    text(lang === "es" ? "Observa el bloque " : "Look at the block "),
    block({ color: "#863b27" }),
    text(
      lang === "es"
        ? " y compáralo con el ejemplo de abajo."
        : " and compare it with the example below.",
    ),
  ]),
  display,
  line([text("ba-la-ma")], center),
  line([text("jaguar")], center),
  title(lang === "es" ? "Notas" : "Notes", 2),
  lang === "es"
    ? line([text("¿Qué detalles se distinguen mejor al ampliar el bloque?")])
    : line([text("Which details are easier to see in the larger block?")]),
  line([]),
];
export const specimen = (lang: string) => [
  title(lang === "es" ? "Muestra tipográfica" : "Type specimen"),
  ...[1, 1.5, 2, 3].map((scale) =>
    line([
      text(scale + "×     Águila  Ch’ol  "),
      block({ scale, color: "#000000" }),
      text("  ¿Qué ves?"),
    ]),
  ),
  title(lang === "es" ? "Línea base" : "Baseline", 2),
  ...[-0.15, 0, 0.15].map((baselineEm) =>
    line([
      text((baselineEm > 0 ? "+" : "") + baselineEm + " em     Ágj  "),
      block({ scale: 2, baselineEm, color: "#863b27" }),
      text("  p’y"),
    ]),
  ),
  display,
  line([text("ba-la-ma")], center),
  { type: "pageBreak" },
  title(lang === "es" ? "Ajuste de línea" : "Line wrapping"),
  line(
    [
      text(
        lang === "es"
          ? "Al final de esta línea, observa el bloque "
          : "At the end of this line, look at the block ",
      ),
      block({ sizePt: 60 }),
      text(lang === "es" ? " junto a otro bloque " : " next to another block "),
      block(),
      block(),
      text(
        lang === "es"
          ? ". ¿Cómo cambia el espacio entre las líneas?"
          : ". How does the line spacing change?",
      ),
    ],
    { narrow: true },
  ),
  line(
    [
      text(
        lang === "es"
          ? "Columna estrecha con bloques contiguos, acentos y trazos descendentes."
          : "A narrow column with adjacent blocks, accents and descenders.",
      ),
    ],
    { narrow: true },
  ),
];

import { encode } from "./codec";
const example = (ids: string, attrs = {}) =>
  block({ ...attrs, raw: encode(ids.split(" ")) });
export const workshop = (lang: string) => [
  title(lang === "es" ? "Escribir con signos" : "Writing with signs"),
  line([
    text(lang === "es" ? "El nombre se escribe " : "The name is written "),
    example("ba vj la hj ma", {
      color: "#863b27",
      sizePt: 42,
      baselineEm: 0.1,
    }),
    text("."),
  ]),
  title(lang === "es" ? "Compara las uniones" : "Compare the joins", 2),
  ...["ba vj la hj ma", "BS ba hj la ES vj ma", "ba hj la vj ma"].map(
    (ids, i) =>
      line([
        example(ids, { sizePt: 54 }),
        text(
          "     " + ["ba|la_ma", "(ba_la)|ma", "ba_la|ma    ·    balama"][i],
        ),
      ]),
  ),
  title(
    lang === "es" ? "Una lectura, dos formas" : "One reading, two forms",
    2,
  ),
  line([
    example("ka", { sizePt: 48 }),
    text("  ka          "),
    example("ka_square", { sizePt: 48 }),
    text("  ka#2"),
  ]),
  title(lang === "es" ? "Buscar por lectura" : "Search by reading", 2),
  line([example("ku", { sizePt: 48 }), text("  TUUN  ·  piedra / stone")]),
  line([
    text(
      lang === "es"
        ? "En esta fuente, TUUN y ku comparten el mismo signo. La lectura no se guarda por separado."
        : "In this font, TUUN and ku share a sign. The reading is not stored separately.",
    ),
  ]),
];
