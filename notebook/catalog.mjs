// Optional snapshot refresh from the sibling Flutter app. No runtime app dependency.
import { readFileSync, writeFileSync } from "node:fs";
const dart = readFileSync(
  "../../../AncientMayaApp/lib/metadata/glyphs_list.dart",
  "utf8",
);
const { signs } = JSON.parse(readFileSync("../spec/syllabary.json", "utf8"));
const roles = {},
  lookup = {};
for (const [entry] of dart.matchAll(/\{[^{}]*'name': '[^']+'[^{}]*\}/g)) {
  const name = entry.match(/'name': '([^']+)'/)[1];
  const list = (k) =>
    Array.from(
      (
        entry.match(new RegExp("'" + k + "': \\[([^\\]]*)\\]"))?.[1] ?? ""
      ).matchAll(/'([^']+)'/g),
      (m) => m[1],
    );
  const role = entry.includes("'affix': true") ? "A" : "M";
  for (const reading of list("phonetic")) {
    if (!signs.some((s) => s.reading === reading)) continue;
    roles[reading] ??= "";
    if (!roles[reading].includes(role)) roles[reading] += role;
  }
  for (const word of list("logographic")) {
    if (!/^[A-Z0-9?'-]+$/.test(word)) continue;
    const sign = signs.find(
      (s) => s.raster.includes(name) && list("phonetic").includes(s.reading),
    );
    (lookup[word] ??= []).push({ name, ...(sign ? { id: sign.id } : {}) });
  }
}
console.log(
  Object.keys(lookup).length,
  lookup.TUUN,
  lookup.CHIIT,
  lookup.AJAW,
  roles.ba,
  roles.la,
  roles.ma,
);
writeFileSync(
  "catalog.json",
  JSON.stringify({ roles, lookup }, null, 1) + "\n",
);
