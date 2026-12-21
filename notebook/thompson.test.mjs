// Run against the production build in a fresh browser context.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import { preview } from "vite";

const { decisions } = JSON.parse(readFileSync("../spec/witten_thompson.json"));
const confirmed = Object.values(decisions).filter(d => d.status === "Confirmed");
const { signs } = JSON.parse(readFileSync("../spec/syllabary.json"));
const browser = await chromium.launch({ channel: "chrome" });
let server;
try {
  server = await preview({
    preview: { host: "127.0.0.1", port: 4196, strictPort: true },
  });
  const page = await browser.newPage();
  page.setDefaultTimeout(8000);
  for (const study of [false, true]) {
    await page.goto("http://127.0.0.1:4196/" + (study ? "UnicodeExplorer.html" : ""));
    if (study) assert.equal(await page.title(), "Unicode Explorer");
    if (!study && !(await page.isVisible("#dock")))
      await page.locator('[data-action="panel"]:visible').first().click();
    const input = page.locator(study ? "#query" : "#findSign");
    const buttons = page.locator(study ? "#grid button" : "#gridSigns button");
    for (const { form, thompson } of confirmed) {
      await input.fill(thompson.replace("T", "t00"));
      assert.equal(await buttons.count(), 1, thompson);
      assert.equal(await buttons.first().getAttribute(study ? "data-key" : "data-action"),
        (study ? "" : "add:") + form, thompson);
    }
    for (const { id, cp, visualReview } of signs.filter(s => s.status === "matched" || s.id === "ba")) {
      if (study) await page.click("#clear");
      const chart = visualReview?.chart ?? "";
      await input.fill(/^T[0-9]+[a-z]*$/.test(chart) ? chart : decisions[id].thompson);
      await buttons.first().click();
      if (!study) await page.click("#dock [data-action=apply]");
      assert.ok((await page.locator(study ? "#line" : ".ProseMirror").textContent())
        .includes(String.fromCodePoint(cp)), id);
    }
    console.log(study ? "Unicode Explorer" : "Notebook", confirmed.length, "lookups and insertions passed");
  }
  await page.goto(new URL("../build/syllabary/ui.html", import.meta.url).href);
  await page.waitForFunction(() => document.body.textContent.startsWith("{") ||
    document.body.textContent.startsWith("FAILED"));
  const report = JSON.parse(await page.locator("body").textContent());
  console.log(report);
  assert.equal(report.count, 0);
  assert.ok(report.loaded);
} finally {
  await server?.close();
  await browser.close();
}
