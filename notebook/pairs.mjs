import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    const page = await browser.newPage({
      viewport: { width: 1400, height: 960 },
    });
    page.setDefaultTimeout(5000);
    await page.goto("http://localhost:5173/");
    await page.waitForSelector(".tiptap:focus");
    await page.keyboard.type("Hola ");
    assert.equal(await page.textContent(".tiptap"), "Hola ");
    assert.equal(
      await page
        .locator(".tiptap p")
        .evaluate((e) =>
          Math.round(parseFloat(getComputedStyle(e).fontSize) * 0.75),
        ),
      50,
    );
    await page.click("[data-action=maya]");
    await page.keyboard.type("bala");
    const left = String.fromCodePoint(
      0xe001,
      0x156fe,
      0x156f0,
      0xe023,
      0x156ff,
    );
    assert.equal(await page.textContent(".live"), left);
    await page.keyboard.press("Space");
    await page.click("[data-action=latin]");
    await page.dblclick(".maya");
    assert.equal(await page.locator("#arrangements button").count(), 6);
    await page.screenshot({ path: "evidence/" + engine.name() + "-pairs.png" });
    await page.getByRole("button", { name: "Bottom affix" }).click();
    await page.click("[data-action=apply]");
    assert.equal(
      await page.textContent(".maya"),
      String.fromCodePoint(0xe001, 0x156ff, 0x156f1, 0xe023, 0x156fe),
    );
    await page.keyboard.press("Meta+z");
    assert.equal(await page.textContent(".maya"), left);
    await page.click("summary");
    page.on("dialog", (d) => d.accept());
    await page.click("#new");
    await page.keyboard.type("Tres ");
    await page.click("[data-action=maya]");
    await page.keyboard.type("balama");
    await page.keyboard.press("Space");
    await page.click("[data-action=latin]");
    assert.equal(
      await page
        .locator(".maya")
        .evaluate((e) =>
          Math.round(parseFloat(getComputedStyle(e).fontSize) * 0.75),
        ),
      50,
    );
    await page.dblclick(".maya");
    assert.equal(await page.locator("#arrangements button").count(), 10);
    await page.screenshot({
      path: "evidence/" + engine.name() + "-triples.png",
    });
    await page.getByRole("button", { name: "Left + bottom affixes" }).click();
    await page.click("[data-action=apply]");
    await page.dblclick(".maya");
    assert.equal(
      await page
        .locator("#arrangements button")
        .first()
        .getAttribute("aria-label"),
      "Left + bottom affixes",
    );
    console.log(engine.name(), "passed");
  } finally {
    await browser.close();
  }
}
