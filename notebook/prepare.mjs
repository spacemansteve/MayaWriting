import { readFileSync, writeFileSync, copyFileSync, mkdirSync } from "node:fs";
const dir = "../build/syllabary/";
const page = readFileSync(dir + "UnicodeExplorer.html", "utf8");
const between = (start, end) => page.split(start)[1].split(end)[0];
const records = JSON.parse(between("const records=", ", controls="));
const controls = JSON.parse(between(", controls=", ", presets="));
const slots = JSON.parse(between("const slots = ", ";\n"));
const parser = page.slice(
  page.indexOf("const joinTokens"),
  page.indexOf("const cellUnits"),
);
if (!parser.includes("function analyze")) throw Error("Unicode Explorer parser changed");
writeFileSync(
  "study.js",
  `export const records=${JSON.stringify(records.map(({ id, cp, label, reading, files, evidence, reviewT }) => ({ id, cp, label, reading, sizes: Object.keys(files ?? {}), number: reviewT ?? evidence?.thompson ?? "", chartNumber: evidence?.thompson ?? "" })))}, controls=${JSON.stringify(controls)}
const byId=new Map(records.map(s=>[s.id,s])), slots=${JSON.stringify(slots)}
${parser}
export {analyze}`,
);
mkdirSync("public", { recursive: true });
for (const file of ["OFL.txt", "LICENSE", "MICROSOFT-LICENSE.txt"])
  copyFileSync("../" + file, "public/" + file);
copyFileSync("THIRD-PARTY-NOTICES.txt", "public/THIRD-PARTY-NOTICES.txt");
copyFileSync("../artwork/LICENSE.txt", "public/ARTWORK-LICENSE.txt");
copyFileSync(dir + "Study.html", "public/Study.html");
copyFileSync("keyboard.html", "public/keyboard.html");
copyFileSync("keyboard-es.html", "public/keyboard-es.html");
copyFileSync(dir + "study/MayaWitten.ttf", "public/MayaWitten.ttf");
// Add an import field only in the local companion. Keep the upstream page unchanged.
const bridge = `
const reverse=new Map([...records.map(s=>[s.cp,s.id]),...Object.entries(controls).map(([id,cp])=>[cp,id])])
const paste=document.createElement('input')
paste.placeholder='Paste Maya text here'
paste.setAttribute('aria-label',paste.placeholder)
el('copy').after(paste)
paste.oninput=()=>{
 const next=Array.from(paste.value,c=>reverse.get(c.codePointAt(0)))
 if(next.includes(undefined)||next.length>128){el('status').textContent='Expected supported signs, controls and spaces, up to 128 characters.';return}
 tokens=next;el('preset').selectedIndex=-1;draw();paste.value=''
}
`;
writeFileSync(
  "public/UnicodeExplorer.html",
  page
    .replace("<title>", '<link rel="icon" href="data:,"><title>')
    .replace("</script></html>", bridge + "</script></html>"),
);
