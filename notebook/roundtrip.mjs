import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { scalars } from "./parser.ts";
mkdirSync("evidence", { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
try {
  const ctx = await browser.newContext({
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await ctx.newPage(),
    study = await ctx.newPage();
  for (const p of [page, study]) p.on("pageerror", console.error);
  await page.goto("http://localhost:5173/");
  await page.waitForSelector(".tiptap", { timeout: 15000 });
  await page.waitForFunction(() =>
    document.body.style.getPropertyValue("--maya"),
  );
  await study.goto("http://localhost:5173/UnicodeExplorer.html");
  await study.click("#copy");
  const raw = await study.evaluate(() => navigator.clipboard.readText());
  assert.equal(
    raw,
    String.fromCodePoint(0xe001, 0x156f0, 0xe023, 0x156f1, 0x15650),
  );
  await page.bringToFront();
  await page.click(".tiptap");
  await page.keyboard.insertText("Observa aquí");
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Meta+v");
  const glyph = page.locator(".maya").first();
  await glyph.waitFor({ timeout: 3000 });
  assert.equal(
    await page.locator(".tiptap").textContent(),
    "Observa " + raw + "aquí",
  );
  await glyph.click();
  await page.keyboard.press("Meta+c");
  await study.bringToFront();
  await study.click('input[placeholder^="Paste"]');
  await study.click("#clear");
  await study.focus('input[placeholder^="Paste"]');
  await study.keyboard.press("Meta+v");
  assert.equal(await study.locator("#line").textContent(), raw);
  console.log(browser.version(), scalars(raw), "round trip");
  for (const [p, s, name] of [
    [study, "#line", "study"],
    [page, ".maya", "notebook"],
  ]) {
    await p.bringToFront();
    await p.locator(s).evaluate((e) => {
      e.style.cssText =
        "display:block;width:160px;height:175px;font-size:175px;color:black;background:white;outline:none;text-align:center;margin:0;line-height:1";
      document.activeElement.blur();
    });
    await p.locator(s).screenshot({ path: "evidence/" + name + ".png" });
  }
  const p = await ctx.newPage();
  p.on("pageerror", console.error);
  await p.goto(page.url());
  await (await import("./editing.mjs")).edit(p);
  await (await import("./typography.mjs")).typography(p);
} finally {
  await browser.close();
}
