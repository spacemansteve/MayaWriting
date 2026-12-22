import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { preview } from "vite";
mkdirSync("evidence", { recursive: true });
const server = await preview({
  preview: { host: "127.0.0.1", port: 4197, strictPort: true },
});
try {
  for (const engine of [chromium, webkit]) {
    const b = await engine.launch(
      engine === chromium ? { channel: "chrome" } : {},
    );
    try {
      const p = await b.newPage({
        locale: "es-GT",
        viewport: { width: 1280, height: 800 },
      });
      p.setDefaultTimeout(4000);
      const errors = [];
      p.on("pageerror", (e) => errors.push(String(e)));
      p.on("dialog", (d) => d.accept());
      await p.goto("http://127.0.0.1:4197/");
      await p.waitForSelector(".tiptap:focus");
      const lang = async (code) => p.selectOption("#language", code);
      const menus = () => p.locator(".identity summary").allTextContents();
      assert.equal((await menus())[0], "Archivo");
      for (const [code, menu, label, warning] of [
        ["en", "Help", "About", "editor to freeze"],
        ["es", "Ayuda", "Acerca de", "deje de responder"],
      ]) {
        await lang(code);
        const explorer = p.locator('header a[href="./UnicodeExplorer.html"]');
        assert.equal(await explorer.textContent(), code === "es" ? "Explorador Unicode ↗" : "Unicode Explorer ↗");
        await p.click(`summary:text("${menu}")`);
        const feedback = p.getByRole("link", {
          name: code === "es" ? "Enviar comentarios" : "Feedback",
          exact: true,
        });
        assert.ok(await feedback.isVisible());
        assert.equal(await feedback.getAttribute("href"), "mailto:AncientMayaApp@gmail.com");
        await p.getByRole("button", { name: label, exact: true }).click();
        const about = p.locator("#aboutDialog");
        assert.equal(await about.isVisible(), true);
        const copy = await about.innerText();
        const intro = about.locator("p.caution");
        assert.ok((await intro.innerText()).includes(warning));
        assert.ok((await intro.innerText()).includes(code === "es" ? "editor experimental" : "experimental editor"));
        assert.ok(!copy.includes("Pakal Notebook"));
        assert.ok(copy.includes(code === "es" ? "Dibujos originales de los glifos © Tommy Witten" : "Original glyph drawings © Tommy Witten"));
        assert.ok(copy.includes("Maya Witten 0.1 · SIL Open Font License 1.1"));
        const coverage = await about.locator("#fontCoverage").innerText();
        assert.match(coverage, /92.*50.*42.*R4/);
        assert.ok(coverage.includes(code === "es" ? "área de uso privado" : "Private Use Area"));
        assert.ok(copy.includes(code === "es" ? "estudió bajo la guía de don Crisanto Kumul" : "studied under Don Crisanto Kumul"));
        assert.ok(copy.includes(code === "es" ? "memorizar varios cientos de glifos" : "memorize several hundred glyphs"));
        assert.equal(await about.locator("a[target=_blank]").count(), 2);
        if (code === "es") await p.click("#closeAbout");
        else await p.keyboard.press("Escape");
        assert.equal(await about.isVisible(), false);
      }
      const companion = await b.newPage();
      await companion.goto("http://127.0.0.1:4197/Study.html");
      await companion.waitForURL("**/UnicodeExplorer.html");
      assert.equal(await companion.title(), "Unicode Explorer");
      assert.equal(await companion.textContent("h1"), "Unicode Explorer");
      await companion.close();
      await p.fill("#name", "Mi clase");
      await p.press("#name", "Enter");
      await p.keyboard.type("El nombre se escribe ");
      await p.click(".tools [data-action=panel]");
      await p.click("[data-action=maya]");
      await p.keyboard.type("balam");
      const draft = await p.textContent(".live");
      await p.screenshot({ path: "evidence/" + engine.name() + "-es.png" });
      const row = await p
        .locator(".dockTop [data-action=apply], .dockTop [data-action=remove]")
        .evaluateAll((nodes) => nodes.map((n) => n.offsetTop));
      assert.equal(row[0], row[1]);
      await lang("en");
      assert.equal(await p.textContent(".live"), draft);
      assert.equal((await menus())[0], "File");
      await p.keyboard.type("a");
      await p.keyboard.press("Space");
      await p.click("[data-action=latin]");
      const text = await p.textContent(".tiptap");
      assert.equal(await p.locator(".maya").count(), 1);
      await lang("es");
      assert.equal(await p.textContent(".tiptap"), text);
      assert.equal(await p.inputValue("#name"), "Mi clase");
      await p.click("#undo");
      assert.equal(await p.locator(".maya").count(), 0);
      await p.click("#redo");
      assert.equal(await p.textContent(".tiptap"), text);
      await p.click("summary:text('Ayuda')");
      assert.equal(
        await p.getAttribute("header a[href*=keyboard]", "href"),
        "./keyboard-es.html",
      );
      await p.click("#lesson");
      assert.equal(await p.textContent("h1"), "Escritura maya");
      await lang("en");
      assert.equal(await p.textContent("h1"), "Escritura maya");
      await p.reload();
      await p.waitForSelector(".tiptap:focus");
      assert.equal((await menus())[0], "File");
      await lang("auto");
      assert.equal((await menus())[0], "Archivo");
      await p.setViewportSize({ width: 375, height: 720 });
      assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
      for (const menu of await p.locator(".identity summary").all()) {
        await menu.click();
        await p.waitForFunction(() => {
          const section = document.querySelector(
            ".identity details[open] section",
          );
          if (!section) return false;
          const rect = section.getBoundingClientRect();
          return rect.left >= 0 && rect.right <= innerWidth;
        });
        await menu.click();
      }
      await p.setViewportSize({ width: 1152, height: 740 });
      await p.selectOption("#kind", "Heading");
      await p.waitForSelector(".tiptap:focus");
      await p.keyboard.type("Mi clase");
      assert.equal(await p.textContent("h1"), "Mi clase");
      await p.click("summary:text('Ayuda')");
      await p.screenshot({ path: "evidence/" + engine.name() + "-help.png" });
      assert.deepEqual(errors, []);
      console.log(engine.name(), "language passed");
    } finally {
      await b.close();
    }
  }
} finally {
  await server.close();
}
