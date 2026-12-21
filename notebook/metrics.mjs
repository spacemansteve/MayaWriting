import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    const p = await browser.newPage();
    await p.goto("http://localhost:5173/");
    await p.waitForFunction(() =>
      document.body.style.getPropertyValue("--maya"),
    );
    const metrics = await p.evaluate(async () => {
      const family = document.body.style.getPropertyValue("--maya");
      const rows = document.createElement("div");
      rows.style.cssText =
        "background:white;padding:20px;width:540px;font:30pt/1.5 Georgia;position:absolute;top:0;left:0;z-index:50";
      document.body.append(rows);
      rows.id = "measure";
      const raw = String.fromCodePoint(
        0xe001,
        0x156f0,
        0xe023,
        0x156f1,
        0x15650,
      );
      const ctx = document.createElement("canvas").getContext("2d");
      return ["Georgia", family].map((font) => {
        ctx.font = "30pt " + font;
        const m = ctx.measureText(font === "Georgia" ? "H" : raw);
        if (font !== "Georgia") {
          const line = document.createElement("div");
          line.innerHTML =
            'H <span style="font-family:' +
            font +
            '">' +
            raw +
            "</span> Escritura maya";
          rows.append(line);
        }
        return [
          font,
          m.actualBoundingBoxAscent + m.actualBoundingBoxDescent,
          m.width,
        ];
      });
    });
    console.log(engine.name(), metrics);
    assert(Math.abs(metrics[0][1] - metrics[1][1]) < 0.6);
    await p
      .locator("#measure")
      .screenshot({ path: "evidence/" + engine.name() + "-metrics.png" });
    await p.goto(
      pathToFileURL(process.cwd() + "/../build/syllabary/ui.html").href,
    );
    await p.waitForFunction(
      () => document.body.textContent.startsWith('{"errors":'),
      null,
      { timeout: 20000 },
    );
    const checks = JSON.parse(await p.textContent("body"));
    console.log(checks);
    assert.equal(checks.count, 0);
  } finally {
    await browser.close();
  }
}
