// Serve only approved production files, with no SPA fallback or host-root aliases.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname } from "node:path";
import { chromium, webkit } from "playwright";

const prefix = "/MayaWriting/";
const files = [
  "index.html",
  "keyboard.html",
  "keyboard-es.html",
  "UnicodeExplorer.html",
  "Study.html",
  "MayaWitten.ttf",
  "LICENSE",
  "MICROSOFT-LICENSE.txt",
  "ARTWORK-LICENSE.txt",
  "OFL.txt",
  "THIRD-PARTY-NOTICES.txt",
];
for (const file of readdirSync("dist/assets")) {
  assert.match(file, /^index-[\w-]+\.(js|css)$/);
  files.push("assets/" + file);
}
assert.deepEqual(
  readdirSync("dist").sort(),
  [...files.filter((f) => !f.includes("/")), "assets"].sort(),
);
const types = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".ttf": "font/ttf",
  ".html": "text/html",
};
const routes = new Map(files.map((f) => [prefix + f, f]));
routes.set(prefix, "index.html");
const server = createServer((req, res) => {
  const file = routes.get(req.url);
  if (!file) return res.writeHead(404).end();
  res.setHeader("Content-Type", types[extname(file)] ?? "text/plain");
  res.end(readFileSync("dist/" + file));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = "http://127.0.0.1:" + server.address().port + prefix;
try {
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch(
      engine === chromium ? { channel: "chrome" } : {},
    );
    try {
      const context = await browser.newContext();
      const errors = [];
      context.on("response", (r) => {
        if (!r.ok()) errors.push(r.url());
      });
      context.on("weberror", (e) => errors.push(String(e.error())));
      const page = await context.newPage();
      page.setDefaultTimeout(10000);
      await page.goto(base);
      await page.waitForSelector(".tiptap");
      await page.waitForFunction(() =>
        document.body.style.getPropertyValue("--maya").startsWith("MayaWitten"),
      );
      assert.ok(
        await page.evaluate(
          async () =>
            document.styleSheets.length > 0 &&
            (await document.fonts.load("16px PakalIcon")).length > 0,
        ),
      );
      const guide = await context.newPage();
      for (const lang of ["es", "en"]) {
        await page.selectOption("#language", lang);
        const links = page.locator('a[href*="keyboard"]');
        assert.ok((await links.count()) >= 2);
        for (const link of await links.all()) {
          const href = await link.evaluate((a) => a.href);
          assert.equal(
            href,
            base + (lang === "es" ? "keyboard-es.html" : "keyboard.html"),
          );
          await guide.goto(href);
          assert.equal(await guide.locator("html").getAttribute("lang"), lang);
        }
      }
      const explorer = await page
        .locator('header a[href*="UnicodeExplorer"]')
        .evaluate((a) => a.href);
      assert.equal(explorer, base + "UnicodeExplorer.html");
      await guide.goto(explorer);
      assert.equal(await guide.title(), "Unicode Explorer");
      await guide.waitForSelector("[data-key]", {
        state: "attached",
        timeout: 10000,
      });
      for (const file of files.filter(
        (f) => f.includes("LICENSE") || f.endsWith(".txt"),
      )) {
        const response = await context.request.get(base + file);
        assert.equal(response.status(), 200);
        assert.equal(
          (await response.body()).length,
          statSync("dist/" + file).size,
        );
      }
      assert.deepEqual(errors, []);
      console.log(engine.name(), "project subdirectory passed");
    } finally {
      await browser.close();
    }
  }
} finally {
  server.close();
}
