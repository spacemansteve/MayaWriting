import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { preview } from "vite";
import { readFileSync, mkdirSync } from "node:fs";
const root = "http://127.0.0.1:4195/";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4195, strictPort: true },
});
const raw = (s) =>
  String.fromCodePoint(...s.split(" ").map((k) => parseInt(k, 16)));
const orig = raw("e001 156f1 e023 156f0 15650"),
  edited = raw("e001 156f1 156bd 156f0 15650"),
  auto = raw("e001 156f0 e023 156f1 15650");
mkdirSync("evidence", { recursive: true });
async function run(engine, label) {
  const b = await engine.launch(
    label === "chrome" ? { channel: "chrome" } : {},
  );
  const p = await b.newPage();
  try {
    const errors = [];
    p.on("pageerror", (e) => {
      console.error(e);
      errors.push(e);
    });
    p.on("dialog", (d) => d.accept());
    p.setDefaultTimeout(3500);
    const k = p.keyboard,
      press = (x) => k.press(x),
      type = (x) => k.type(x),
      click = (s) => p.click(s),
      act = (a) => click('[data-action="' + a + '"]:visible');
    const glyphs = () => p.locator(".tiptap .maya").allTextContents();
    const live = () => p.locator(".live").textContent();
    const open = async () => {
      await p.goto(root);
      await p.waitForFunction(() =>
        document.body.style.getPropertyValue("--maya"),
      );
      await click(".tiptap");
    };
    await open();
    await p.fill("#name", "Mixed writing");
    await p.press("#name", "Enter");
    assert.equal(await p.title(), "Mixed writing · Pakal Notebook");
    await click("#smaller");
    assert.equal(await p.inputValue("#size"), "49");
    await type("A");
    await act("maya");
    await type("ba");
    await press("Space");
    await act("latin");
    await type("B");
    const sizes = () =>
      p.locator(".tiptap p").evaluate((p) => {
        const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
        const result = [];
        while (walker.nextNode())
          result.push(
            Math.round(
              parseFloat(
                getComputedStyle(walker.currentNode.parentElement).fontSize,
              ) * 0.75,
            ),
          );
        return result;
      });
    assert.deepEqual(await sizes(), [49, 49, 49]);
    await press("Meta+a");
    await click("#larger");
    assert.deepEqual(await sizes(), [50, 50, 50]);
    await open();
    await k.insertText("El nombre se escribe ");
    await act("panel");
    for (const id of ["ba", "vj", "la", "hj", "ma"]) await act("add:" + id);
    assert.equal(await live(), orig);
    const study = await b.newPage();
    await study.goto(root + "UnicodeExplorer.html");
    await study.click("#clear");
    for (const id of ["ba", "vj", "la", "hj", "ma"])
      await study.click(
        ["vj", "hj"].includes(id)
          ? "[data-op=" + id + "]"
          : "[data-key=" + id + "]",
      );
    const reference = await study.locator("#line").textContent();
    assert.equal(reference, orig);
    async function compare(page, selector, name) {
      await page.bringToFront();
      await page.locator(selector).evaluate((el) => {
        const block = document.createElement("div");
        block.id = "parity";
        block.textContent = el.textContent;
        block.style.cssText =
          "position:fixed;top:0;left:0;z-index:200;color:black;background:white;font-size:175px;line-height:1;height:175px;width:160px;text-align:center;white-space:nowrap";
        block.style.fontFamily = getComputedStyle(el).fontFamily;
        document.body.append(block);
      });
      await page.evaluate(() => document.fonts.ready);
      await page
        .locator("#parity")
        .screenshot({ path: "evidence/" + label + "-" + name + "-175.png" });
      await page.locator("#parity").evaluate((e) => e.remove());
    }
    await compare(study, "#line", "study");
    await compare(p, ".live", "live");
    await study.close();

    await p.screenshot({ path: "evidence/" + label + "-panel.png" });
    await act("apply");
    assert.deepEqual(await glyphs(), [orig]);
    await press("Meta+z");
    assert.deepEqual(await glyphs(), []);
    await press("Meta+Shift+z");
    assert.deepEqual(await glyphs(), [orig]);
    console.log(label, "palette passed");
    await act("panel");
    await press("Meta+z");
    await act("maya");
    await type("b");
    assert.equal(await live(), "b");
    assert.equal(await p.textContent(".live .pendingLetters"), "b");
    await p
      .locator(".tiptap p")
      .screenshot({ path: "evidence/" + label + "-pending.png" });
    await type("a");
    assert.equal(await live(), raw("e001"));
    await p
      .locator(".tiptap p")
      .screenshot({ path: "evidence/" + label + "-resolved.png" });
    await type("|l");
    assert.equal(await live(), raw("e001") + "l");
    await type("a_ma");
    assert.equal(await live(), orig);
    await press("Space");
    await act("latin");
    await type(".");
    assert.equal(
      await p.textContent(".tiptap"),
      "El nombre se escribe " + orig + ".",
    );
    await press("Meta+z");
    assert.deepEqual(await glyphs(), [orig]);
    await press("Meta+Shift+z");
    console.log(label, "inline passed");
    await click(".maya");
    await click('summary:text("Maya")');
    await click("#ochre");
    await press("Enter");
    await press("ArrowRight");
    await press("ArrowRight");
    await type("l");
    assert.equal(await live(), orig + "l");
    await type("i");
    assert.equal(await live(), edited);
    await press("Escape");
    assert.deepEqual(await glyphs(), [orig]);
    await p.dblclick(".maya");
    await press("ArrowRight");
    await press("ArrowRight");
    await type("li");
    assert.equal(await live(), edited);
    await act("apply");
    assert.deepEqual(await glyphs(), [edited]);
    assert.equal(
      await p.locator(".maya").evaluate((e) => e.style.color),
      "rgb(134, 59, 39)",
    );
    await press("Meta+z");
    assert.deepEqual(await glyphs(), [orig]);
    await press("Meta+Shift+z");
    assert.deepEqual(await glyphs(), [edited]);
    console.log(label, "edit passed");
    await open();
    await act("maya");
    await type("ba");
    if (!(await p.isVisible("#dock"))) await act("panel");
    await act("add:vj");
    await type("la_ma");
    assert.equal(await live(), orig);
    await press("Space");
    await type("balama");
    assert.equal(await live(), auto);
    await press("Space");
    assert.deepEqual(await glyphs(), [orig, auto]);
    await press("Meta+z");
    assert.deepEqual(await glyphs(), [orig]);
    await act("latin");
    await open();
    await press("Control+Shift+y");
    await k.insertText("ba|la_ma");
    assert.equal(await live(), orig);
    await act("panel");
    for (const partial of ["ba | la _", "ba | la", "ba |", "ba", ""]) {
      await press("Backspace");
      if (partial)
        assert.equal(
          await p.locator("#parts").textContent(),
          partial.replaceAll(" ", ""),
        );
    }
    for (let i = 0; i < 5; i++) await press("Meta+Shift+z");
    assert.equal(await live(), orig);
    await press("Escape");
    await act("maya");
    await p.evaluate(() => {
      const el = document.querySelector("#phonetic");
      el.dispatchEvent(new CompositionEvent("compositionstart"));
      el.value = "tz’a";
      el.dispatchEvent(
        new InputEvent("input", { data: "tz’a", isComposing: true }),
      );
      el.dispatchEvent(
        new CompositionEvent("compositionend", { data: "tz’a" }),
      );
    });
    assert.equal(await p.textContent("#parts"), "tz'a");
    await press("Escape");
    await act("maya");
    await type("ba|");
    assert.equal(await live(), raw("e001"));
    await click('summary:text("File")');
    await click("#save");
    await act("return");
    assert.equal(await live(), raw("e001"));
    await press("Backspace");
    await press("Space");
    await type("ka");
    await press("Tab");
    assert.equal(await live(), raw("1564a"));
    await press("Space");
    await type("balama");
    await press("ArrowDown");
    await press("Enter");
    assert.equal(await live(), orig);
    await press("Space");
    await type("?");
    await p.fill("#findSign", "piedra");
    await press("Enter");
    assert.equal(await live(), raw("15559"));
    await press("Space");
    await act("latin");
    assert.deepEqual(await glyphs(), [
      raw("e001"),
      raw("1564a"),
      orig,
      raw("15559"),
    ]);
    const gaps = () =>
      p
        .locator(".tiptap .maya")
        .evaluateAll((nodes) =>
          nodes.map(
            (node) => parseFloat(getComputedStyle(node).marginInlineEnd) > 0,
          ),
        );
    assert.deepEqual(await gaps(), [true, true, true, false]);
    await p.locator(".maya").last().click();
    await press("ArrowLeft");
    await type(", ");
    assert.deepEqual(await gaps(), [true, true, false, false]);
    await press("Backspace");
    await press("Backspace");
    assert.deepEqual(await gaps(), [true, true, true, false]);
    console.log(
      label,
      "history, input method, pinning, spacing and lookup passed",
    );
    await open();
    await p.setInputFiles("#json", "fixtures/v1.pakal.json");
    await p.waitForSelector(".maya");
    const before = await glyphs();
    await p.locator(".maya").first().click();
    await click('summary:text("Maya")');
    await act("edit");
    await act("apply");
    assert.deepEqual(await glyphs(), before);
    await p.locator(".maya").last().click();
    await click('summary:text("Maya")');
    await act("edit");
    await press("ArrowRight");
    await press("ArrowRight");
    await type("ka#2");
    await act("apply");
    const replaced = raw("e001 156f0 1564a 156f1 15650");
    assert.deepEqual(await glyphs(), [auto, replaced]);
    assert.equal(
      await p
        .locator(".maya")
        .last()
        .evaluate((e) => e.style.fontSize),
      "60pt",
    );
    const save = async (id, name) => {
      const d = p.waitForEvent("download");
      await click('summary:text("File")');
      await click(id);
      await (await d).saveAs("evidence/" + label + name);
    };
    await save("#save", "-direct.pakal.json");
    await open();
    await p.setInputFiles("#json", "evidence/" + label + "-direct.pakal.json");
    await p.waitForSelector(".maya");
    assert.deepEqual(await glyphs(), [auto, replaced]);
    await save("#export", "-direct.html");
    assert(
      readFileSync("evidence/" + label + "-direct.html", "utf8").includes(
        replaced,
      ),
    );
    if (label === "chrome")
      await p.pdf({ path: "evidence/direct.pdf", preferCSSPageSize: true });
    await open();
    await k.insertText("¡Sí! 😄 ");
    const paste = async (s) =>
      p.evaluate((s) => {
        const d = new DataTransfer();
        d.setData("text/plain", s);
        document.activeElement.dispatchEvent(
          new ClipboardEvent("paste", {
            bubbles: true,
            cancelable: true,
            clipboardData: d,
          }),
        );
      }, s);
    await paste(orig);
    await click(".maya");
    await press("Enter");
    await press("ArrowRight");
    await press("ArrowRight");
    await type("li");
    await act("apply");
    assert.deepEqual(await glyphs(), [edited]);
    await press("Meta+z");
    assert.deepEqual(await glyphs(), [orig]);
    await open();
    const broken = raw("15534 156f0");
    await paste(broken);
    await click(".maya");
    await click('summary:text("Maya")');
    await act("edit");
    assert.match(await p.textContent("#problem"), /Unrecognized/);
    await act("apply");
    assert.deepEqual(await glyphs(), [broken]);
    await open();
    await click('summary:text("Edit")');
    await act("notation");
    await p.fill("#source", "ba_la|ma");
    await act("read");
    assert.equal(await live(), auto);
    await click('summary:text("File")');
    await click("#save");
    await act("discard");
    assert.deepEqual(await glyphs(), []);
    console.log(label, "v1, pasted edit, serialization and fallback passed");

    await open();
    await act("maya");
    await type("ba_");
    await paste(raw("15534"));
    await act("discard");
    assert.deepEqual(await glyphs(), [raw("15534")]);
    await open();
    await click('summary:text("Help")');
    await click("#workshop");
    await save("#save", "-workshop.pakal.json");
    if (label === "chrome") {
      await p.pdf({ path: "evidence/workshop.pdf", preferCSSPageSize: true });
      const guide = await b.newPage();
      await guide.goto(root + "keyboard.html");
      await guide.pdf({
        path: "evidence/keyboard.pdf",
        preferCSSPageSize: true,
      });
      await guide.close();
    }
    await open();
    await k.insertText("¿Dónde? 😄");
    await press("Shift+ArrowLeft");
    await act("maya");
    await type("ba");
    await p.locator(".tiptap").click({ position: { x: 2, y: 5 } });
    await act("apply");
    assert.equal(await p.textContent(".tiptap"), "¿Dónde? " + raw("e001"));
    await act("latin");
    await press("Meta+z");
    assert.equal(await p.textContent(".tiptap"), "¿Dónde? 😄");
    await open();
    await p.selectOption("#kind", "Heading");
    await act("maya");
    await type("ba");
    await press("Space");
    assert.equal(
      await p
        .locator("h1 .maya")
        .evaluate((e) =>
          Math.round(parseFloat(getComputedStyle(e).fontSize) * 0.75),
        ),
      50,
    );
    await act("latin");
    await press("Enter");
    await paste(
      Array.from({ length: 48 }, (_, i) => "Párrafo " + i).join("\n"),
    );
    await p.setViewportSize({ width: 980, height: 820 });
    if (!(await p.isVisible("#dock"))) await act("panel");
    await act("maya");
    await type("ba");
    const box = await p.locator(".live").boundingBox();
    const panel = await p.locator("#dock").boundingBox();
    assert(
      box.y >= 0 && box.y + box.height <= panel.y,
      JSON.stringify([box, panel]),
    );
    await p.screenshot({ path: "evidence/" + label + "-narrow.png" });
    await press("Escape");
    console.log(label, "selection, heading and drawer passed");

    assert.deepEqual(errors, []);
    console.log(label, b.version(), "passed");
  } catch (e) {
    console.log(
      label,
      await p.evaluate(() => [
        document.activeElement?.id,
        document.querySelector(".tiptap")?.innerHTML?.slice(-500),
        document.querySelector("#hint")?.textContent,
      ]),
    );
    await p.screenshot({ path: "evidence/" + label + "-failed.png" });
    throw e;
  } finally {
    await b.close();
  }
}
try {
  for (const [engine, label] of [
    [chromium, "chrome"],
    [webkit, "webkit"],
  ])
    try {
      await run(engine, label);
    } catch (e) {
      console.error(e);
      process.exitCode = 1;
    }
} finally {
  await server.close();
}
