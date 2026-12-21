import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { preview } from "vite";
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { scan, scalars } from "./parser.ts";
import { records, controls } from "./study.js";
const digest = createHash("sha256")
  .update(readFileSync("dist/MayaWitten.ttf"))
  .digest("hex")
  .slice(0, 8);
const fixtures = [
  "15534",
  "E001 156F0 E023 156F1 15650",
  "15534 156F0 1554C",
  "15534 156F1 15534",
  "156FC 15534 156F0 15534 156F0 15534 156FD 156F1 E042",
  "15529 156F9 156F4",
  "15534 15704",
  "15534 156FE 156F0 156FC 15534 156F1 15534 156FD",
  "1D2F3 156F1 15529",
  "156FC 156FC 15534 156F0 15559 156FD 156F1 E042 156FD 156F0 1554C",
].map((line) =>
  String.fromCodePoint(...line.split(" ").map((s) => parseInt(s, 16))),
);
for (const raw of fixtures)
  assert.deepEqual(scan(raw), [{ maya: true, raw }], scalars(raw));
assert.deepEqual(
  scan(fixtures.join("")).map((p) => p.raw),
  fixtures,
);
const broken = fixtures[0] + String.fromCodePoint(controls.hj);
assert(scan(broken)[0].warning);
assert.equal(records.find(s => s.id === "pe").cp, 0x155ff);
assert(scan(String.fromCodePoint(0x156dd))[0].warning);
assert.equal(records.length, 112);
const text = "¡Ch’ol!  ¿Águila? 😄 " + fixtures.join("") + "…\n\n" + broken;
assert.equal(
  scan(text)
    .map((p) => p.raw)
    .join(""),
  text,
);
mkdirSync("evidence", { recursive: true });
const server = await preview({
  preview: { host: "127.0.0.1", port: 4193, strictPort: true },
});
const base = "http://127.0.0.1:4193/";
const chrome = () => chromium.launch({ channel: "chrome" });
const errors = [];
async function page(browser, url = base) {
  const p = await browser.newPage();
  p.setDefaultTimeout(6000);
  p.on("pageerror", (err) => {
    console.log(err);
    errors.push(err);
  });
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 200));
  });
  p.on("dialog", (d) => d.accept());
  await p.goto(url);
  if (url === base)
    await p.waitForFunction(
      (hash) => document.querySelector("#font")?.textContent.includes(hash),
      digest,
    );
  return p;
}
async function paste(p, s, format = "text/plain") {
  await p.evaluate(
    ([s, format]) => {
      const d = new DataTransfer();
      d.setData(format, s);
      document.querySelector(".tiptap").dispatchEvent(
        new ClipboardEvent("paste", {
          clipboardData: d,
          bubbles: true,
          cancelable: true,
        }),
      );
    },
    [s, format],
  );
}
const glyphs = (p) => p.locator(".maya").allTextContents();
async function download(p, selector, path) {
  const event = p.waitForEvent("download");
  await p.click('summary:text("File")');
  await p.click(selector);
  await (await event).saveAs("evidence/" + path);
}
async function menu(p, id) {
  await p.click(
    ["lesson", "specimen", "workshop"].includes(id)
      ? 'summary:text("Help")'
      : 'summary:text("File")',
  );
  await p.click("#" + id);
}
async function capture(p, s, name) {
  await p.locator(s).evaluate((e) => {
    const el = e.cloneNode(true);
    el.id = "capture";
    el.style.cssText =
      "display:block;height:175px;width:160px;font-size:175px;font-weight:normal;text-align:center;line-height:1;color:black;background:white;position:fixed;top:0;left:0;z-index:100;white-space:nowrap";
    el.style.fontFamily = getComputedStyle(e).fontFamily;
    document.body.append(el);
  });
  await p.evaluate(() => document.fonts.ready);
  const img = await p
    .locator("#capture")
    .screenshot({ path: "evidence/" + name + ".png" });
  await p.locator("#capture").evaluate((e) => e.remove());
  return img;
}
async function run(engine, label) {
  let b = await engine();
  try {
    console.log(label, b.version());
    const study = await page(b, base + "UnicodeExplorer.html"),
      p = await page(b);
    await p.click(".tiptap");
    await paste(p, text);
    assert.deepEqual(await glyphs(p), [...fixtures, broken]);
    for (const [i, raw] of fixtures.entries()) {
      const copy = await study.evaluate((s) => {
        const field = document.querySelector('input[placeholder^="Paste"]');
        field.value = s;
        field.dispatchEvent(new Event("input"));
        const d = new DataTransfer();
        document
          .querySelector("#line")
          .dispatchEvent(
            new ClipboardEvent("copy", { clipboardData: d, cancelable: true }),
          );
        return d.getData("text/plain");
      }, raw);
      assert.equal(copy, raw);
      const a = await capture(study, "#line", label + "-study-" + i);
      const c = await capture(p, ".maya >> nth=" + i, label + "-editor-" + i);
      if (!a.equals(c)) console.log("Check image pair", i);
    }
    await p.click('summary:text("View")');
    await p.click("#inspect");
    assert.equal(await p.locator(".warning").count(), 1);
    await p.focus(".tiptap");
    await p.keyboard.press("Meta+a");
    const copied = await p.evaluate(() => {
      const d = new DataTransfer();
      document.querySelector(".tiptap").dispatchEvent(
        new ClipboardEvent("cut", {
          clipboardData: d,
          bubbles: true,
          cancelable: true,
        }),
      );
      return d.getData("text/plain");
    });
    assert.equal(copied, text);
    assert.equal((await glyphs(p)).length, 0);
    await p.keyboard.press("Meta+z");
    assert.deepEqual(await glyphs(p), [...fixtures, broken]);
    await p.keyboard.press("Meta+Shift+z");
    assert.equal((await glyphs(p)).length, 0);
    await p.keyboard.press("Meta+z");
    await p.locator(".maya").nth(1).click();
    await p.click('summary:text("Maya")');
    await p.click("#ochre");
    await p.click('summary:text("Maya")');
    assert.equal(await p.inputValue("#blockGap"), "0.1");
    await p.fill("#blockGap", "0.2");
    await p.press("#blockGap", "Enter");
    await download(p, "#save", label + ".json");
    const file = JSON.parse(readFileSync("evidence/" + label + ".json"));
    assert.equal(file.font.name, "MayaWitten.ttf");
    assert.deepEqual(
      file.content.content
        .flatMap((n) => n.content ?? [])
        .filter((n) => n.type === "mayaBlock")
        .map((n) => n.attrs.raw),
      [...fixtures, broken],
    );
    await b.close();
    b = await engine();
    const q = await page(b);
    await q.setInputFiles("#json", "evidence/" + label + ".json");
    await q.waitForSelector(".maya");
    assert.deepEqual(await glyphs(q), [...fixtures, broken]);
    assert.equal(
      await q
        .locator(".maya")
        .nth(1)
        .evaluate((e) => e.style.color),
      "rgb(134, 59, 39)",
    );
    assert.equal(await q.inputValue("#blockGap"), "0.2");
    await download(q, "#export", label + ".html");
    copyFileSync("dist/MayaWitten.ttf", "evidence/MayaWitten.ttf");
    const html = await page(
      b,
      new URL("./evidence/" + label + ".html", import.meta.url).href,
    );
    await html.evaluate(() => document.fonts.ready);
    assert.ok((await html.getAttribute('meta[name="maya-font"]', "content")).startsWith("MayaWitten.ttf · "));
    assert.deepEqual(await glyphs(html), [...fixtures, broken]);
    for (const page of [q, html]) {
      const gap = await page
        .locator(".maya")
        .first()
        .evaluate((el) => {
          const style = getComputedStyle(el);
          return parseFloat(style.marginInlineEnd) / parseFloat(style.fontSize);
        });
      assert(Math.abs(gap - 0.2) < 0.001);
    }
    assert.equal(await html.locator("script,button").count(), 0);
    assert(
      await html.evaluate(() =>
        [...document.fonts].some((f) => f.status === "loaded"),
      ),
    );
    await html.screenshot({ path: "evidence/" + label + "-html.png" });
    file.font.digest = "0".repeat(64);
    const open = async () =>
      q.setInputFiles("#json", {
        name: "check.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(file)),
      });
    await open();
    await q.waitForSelector("#warning:not(:empty)");
    await q.setInputFiles("#ttf", "dist/MayaWitten.ttf");
    await q.waitForSelector("#warning:empty", { state: "attached" });
    file.content.content[0].content[1].attrs.color = "red;display:none";
    await open();
    await q.waitForFunction(() =>
      document.querySelector("#notice").textContent.includes("Invalid"),
    );
    assert.deepEqual(await glyphs(q), [...fixtures, broken]);
    await menu(q, "specimen");
    await download(q, "#save", label + "-specimen.pakal.json");
    await q.evaluate(() => document.fonts.ready);
    await q.screenshot({
      path: "evidence/" + label + "-specimen.png",
      fullPage: true,
    });
    if (label === "chrome") {
      await q.pdf({
        path: "evidence/specimen.pdf",
        preferCSSPageSize: true,
        printBackground: true,
      });
      assert.match(
        execFileSync("pdfinfo", ["evidence/specimen.pdf"], {
          encoding: "utf8",
        }),
        /Pages:\s+2\b/,
      );
      execFileSync("pdftotext", ["evidence/specimen.pdf", "evidence/pdf.txt"]);
      console.log(
        "PDF raw found",
        readFileSync("evidence/pdf.txt", "utf8").includes(fixtures[1]),
      );
      execFileSync("pdftoppm", [
        "-scale-to",
        "1100",
        "-png",
        "evidence/specimen.pdf",
        "evidence/page",
      ]);
    }
    await menu(q, "lesson");
    await download(q, "#save", label + "-sample.pakal.json");
    await q.click('summary:text("File")');
    await q.selectOption("#paper", "A4");
    await q.click('summary:text("File")');
    await q.locator(".maya").first().click();
    await q.fill("#size", "44");
    await q.press("#size", "Enter");
    assert.equal(
      await q
        .locator(".maya")
        .first()
        .evaluate((e) => e.style.fontSize),
      "44pt",
    );
    await q.click('summary:text("Maya")');
    await q.click("#reset");
    await q.focus(".tiptap");
    await q.keyboard.press("ArrowRight");
    await q.keyboard.insertText("ñ");
    assert.match(await q.locator(".tiptap").textContent(), /ñ and/);
    await q.click('summary:text("Insert")');
    await q.click("#break");
    await q.waitForSelector(".break");
    await download(q, "#save", label + "-lesson.json");
    const lesson = JSON.parse(
      readFileSync("evidence/" + label + "-lesson.json"),
    );
    assert.equal(lesson.settings.paper, "A4");
    await menu(q, "new");
    await q.setInputFiles("#json", "evidence/" + label + "-lesson.json");
    await q.waitForSelector(".break");
    assert.equal(await q.inputValue("#paper"), "A4");
    assert.equal((await glyphs(q)).length, 2);
    await q.click('summary:text("Insert")');
    await q.click("#table");
    await q.waitForSelector("td");
    await download(q, "#save", label + "-table.json");
    await menu(q, "new");
    await paste(
      q,
      "<p>¡Sí!</p><script>alert(1)</script><p>" + fixtures[0] + "</p>",
      "text/html",
    );
    assert.deepEqual(await glyphs(q), [fixtures[0]]);
    assert.equal(
      await q.locator(".tiptap").textContent(),
      "¡Sí!" + fixtures[0],
    );
    await q.waitForFunction(() =>
      Object.keys(localStorage).some(
        (key) =>
          key.startsWith("pakal.recovery.v1.") &&
          localStorage.getItem(key)?.includes("¡Sí!"),
      ),
    );
    await menu(q, "new");
    await menu(q, "draft");
    assert.deepEqual(await glyphs(q), [fixtures[0]]);
    console.log(label, "passed");
  } finally {
    await b.close();
  }
}
try {
  for (const [launch, label] of [
    [chrome, "chrome"],
    [() => webkit.launch(), "webkit"],
  ]) {
    try {
      await run(launch, label);
    } catch (e) {
      console.error(e);
      process.exitCode = 1;
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await server.close();
}
