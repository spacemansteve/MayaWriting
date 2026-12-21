import {
  signs,
  parseOne,
  describe,
  encode,
  decode,
  type Tree,
} from "./codec.ts";
import catalog from "./catalog.json" with { type: "json" };
// The compatible subset of AncientMayaApp/lib/metadata/quadrat.dart, in app order.
// Maya Witten supplies the actual dimensions. A = affix, M = main.
const templates = [
  ["201", "AM", "H(0,1)"],
  ["202", "MA", "H(0,1)"],
  ["201b", "MA", "V(0,1)"],
  ["201t", "AM", "V(0,1)"],
  ["203", "MM", "H(0,1)"],
  ["301", "AAM", "H(0,V(1,2))"],
  ["302", "AMA", "H(0,V(1,2))"],
  ["307", "MAA", "H(V(0,1),2)"],
  ["309", "AMA", "H(V(0,1),2)"],
  ["317", "MMM", "H(0,V(1,2))"],
  ["318", "MMA", "V(H(0,1),2)"],
  ["410", "MMMM", "H(V(0,1),V(2,3))"],
  ["504", "AMMMM", "H(0,V(1,2),V(3,4))"],
];
const roles: Record<string, string> = catalog.roles;
export function matches(ids: string[]) {
  return templates
    .filter(
      ([, types]) =>
        types.length === ids.length &&
        ids.every((id, i) => roles[signs.get(id)!.reading]?.includes(types[i])),
    )
    .map(([name, , shape]) => ({
      name,
      tree: shape.replace(/\d/g, (n) => ids[+n]),
    }));
}
export type Option = {
  name?: string;
  tokens: string[];
  raw: string;
  tree: string;
  score: number;
  reason: string;
};
function rank(node: Tree, tree: string, previous?: string) {
  const patterns = matches(node.signs.map((s) => s.id));
  const index = patterns.findIndex((t) => t.tree === tree);
  const fit = node.boxes.map(([, , w, h], i) => {
    const sizes = signs.get(node.signs[i].id)!.sizes;
    return Math.min(
      2,
      ...sizes.map((size) => {
        const [a, b] = size.split("x").map(Number);
        return Math.abs(Math.log(w / h / (a / b)));
      }),
    );
  });
  const min = Math.min(...node.boxes.map(([, , w, h]) => Math.min(w, h)));
  const score =
    (index < 0 ? 0 : 100 - index * 5) +
    min / 100 -
    fit.reduce((a, b) => a + b, 0) +
    (previous && tree.startsWith(previous.slice(0, 2)) ? 0.2 : 0);
  const reason =
    (index < 0 ? "Experimental fit" : "App quadrat " + patterns[index].name) +
    " · minimum side " +
    min +
    " units";
  return { score, reason };
}
export function arrange(tokens: string[], explicit = false, previous?: string) {
  const options: Option[] = [];
  const gaps: number[] = [];
  for (let i = 1; i < tokens.length; i++)
    if (
      (signs.has(tokens[i]) || tokens[i] === "BS") &&
      !["BS", "hj", "vj"].includes(tokens[i - 1])
    )
      gaps.push(i);
  let error = "";
  if (explicit && gaps.length)
    return { options, error: "Add _ or | before token " + (gaps[0] + 1) };
  if (gaps.length > 5)
    return { options, error: "More than five open boundaries. Specify joins." };
  const seen = new Set<string>();
  function consider(candidate: string[]) {
    try {
      const raw = encode(candidate);
      if (seen.has(raw)) return;
      seen.add(raw);
      const node = parseOne(decode(raw)),
        tree = describe(node);
      const rated = rank(node, tree, previous);
      options.push({
        tokens: candidate,
        raw,
        tree,
        ...rated,
        reason: gaps.length ? rated.reason : "Explicit sequence",
      });
    } catch (e) {
      error = (e as Error).message;
    }
  }
  // An inferred weight belongs to the proposal, never to the input tokens.
  // Thus adding a third syllable still starts from the original readings.
  const pair = tokens.filter((id) => signs.has(id));
  if (
    pair.length === 2 &&
    tokens.every((id) => signs.has(id) || /^(hj|vj|C[123])$/.test(id))
  ) {
    const [a, b] = pair;
    const forms: [string, string[]][] = [
      ["Left affix", [a, "C1", "hj", b, "C2"]],
      ["Top affix", [a, "C1", "vj", b, "C2"]],
      ["Right affix", [a, "C2", "hj", b, "C1"]],
      ["Bottom affix", [a, "C2", "vj", b, "C1"]],
      ["Two across", [a, "hj", b]],
      ["Two stacked", [a, "vj", b]],
    ];
    if (tokens.length !== 2) {
      // Preserve even nonstandard compression verbatim until the writer opts in.
      consider(tokens);
      if (!options.length) return { options, error };
      options[0].name =
        forms.find(([, ids]) => encode(ids) === options[0].raw)?.[0] ??
        "Custom";
    }
    for (const [name, ids] of forms) {
      const count = options.length;
      consider(ids);
      if (options.length > count) {
        options[count].name = name;
        options[count].reason =
          name + " · " + (count === 0 ? "assisted" : "alternative");
      }
    }
    return { options, error: "" };
  }
  for (let mask = 0; mask < 2 ** gaps.length; mask++) {
    const candidate = tokens.slice();
    gaps.forEach((pos, i) =>
      candidate.splice(pos + i, 0, mask & (1 << i) ? "vj" : "hj"),
    );
    consider(candidate);
    // The two other three-leaf structures need horizontal subgroups.
    if (
      gaps.length &&
      candidate.length === 5 &&
      [0, 2, 4].every((i) => signs.has(candidate[i]))
    ) {
      if (candidate[1] === "hj" && candidate[3] === "vj")
        consider(["BS", ...candidate.slice(0, 3), "ES", ...candidate.slice(3)]);
      if (candidate[1] === "vj" && candidate[3] === "hj")
        consider([...candidate.slice(0, 2), "BS", ...candidate.slice(2), "ES"]);
    }
  }
  options.sort((a, b) => b.score - a.score);
  if (
    options.length &&
    pair.length === 3 &&
    (tokens.length === 3 || !gaps.length) &&
    tokens.every((id) => signs.has(id) || /^(BS|ES|hj|vj|C[123])$/.test(id))
  ) {
    const [a, b, c] = pair;
    const forms = [
      ["Left + stack", [a, "hj", b, "vj", c]],
      ["Stack + right", [a, "vj", b, "hj", c]],
      ["Pair above", ["BS", a, "hj", b, "ES", "vj", c]],
      ["Pair below", [a, "vj", "BS", b, "hj", c, "ES"]],
      ["Three across", [a, "hj", b, "hj", c]],
      ["Three stacked", [a, "vj", b, "vj", c]],
      [
        "Left + top affixes",
        [a, "C1", "hj", "BS", b, "C1", "vj", c, "C2", "ES", "C2"],
      ],
      [
        "Left + bottom affixes",
        [a, "C1", "hj", "BS", b, "C2", "vj", c, "C1", "ES", "C2"],
      ],
      [
        "Top + right affixes",
        ["BS", a, "C1", "vj", b, "C2", "ES", "C2", "hj", c, "C1"],
      ],
      [
        "Bottom + right affixes",
        ["BS", a, "C2", "vj", b, "C1", "ES", "C2", "hj", c, "C1"],
      ],
    ] as [string, string[]][];
    for (const [, ids] of forms) consider(ids);
    for (const option of options)
      option.name =
        forms.find(([, ids]) => encode(ids) === option.raw)?.[0] ?? "Custom";
  }
  return { options, error: options.length ? "" : error };
}
