import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { chromium, webkit } from "playwright";
import { preview } from "vite";
mkdirSync("evidence", { recursive: true });
const server = await preview({
  preview: { host: "127.0.0.1", port: 4198, strictPort: true },
});
try {
  for (const engine of [chromium, webkit]) {
    const b = await engine.launch(
      engine === chromium ? { channel: "chrome" } : {},
    );
    try {
      const context = await b.newContext({ locale: "en-US" });
      const errors = [];
      let accept = true;
      async function page() {
        const p = await context.newPage();
        p.setDefaultTimeout(4000);
        p.on("pageerror", (e) => errors.push(String(e)));
        p.on("dialog", (d) => (accept ? d.accept() : d.dismiss()));
        await p.goto("http://127.0.0.1:4198/");
        await p.waitForSelector(".tiptap:focus");
        return p;
      }
      const p = await page();
      const action = async (id, tab = p) => {
        await tab.click('summary:text("File")');
        await tab.click("#" + id);
      };
      const recent = async (name, tab = p) => {
        await action("recent", tab);
        await tab
          .locator("#recentList")
          .getByText(name, { exact: true })
          .first()
          .click();
      };
      const name = async (s) => {
        await p.fill("#name", s);
        await p.press("#name", "Enter");
      };
      const text = async (tab = p) => tab.textContent(".tiptap");
      const stored = async () =>
        p.evaluate(() =>
          Object.keys(localStorage)
            .filter((k) => k.startsWith("pakal.recovery.v1."))
            .map((k) => JSON.parse(localStorage.getItem(k)).data),
        );
      const waitBackup = (tab) =>
        tab.waitForFunction(
          () =>
            document.querySelector("#state").textContent ===
            "Draft saved locally",
        );
      await name("Saludo");
      await p.keyboard.type("bix a beel");
      await waitBackup(p);
      await p.keyboard.type("!");
      const event = p.waitForEvent("download");
      await p.keyboard.press("Meta+s");
      const download = await event;
      const data = JSON.parse(readFileSync(await download.path(), "utf8"));
      assert.equal(download.suggestedFilename(), "Saludo.pakal.json");
      assert.deepEqual(await stored(), [data]);
      await action("new");
      await action("draft");
      assert.equal(await text(), "bix a beel!");
      await action("new");
      await name("Glifos");
      await p.click("[data-action=maya]");
      await p.keyboard.type("balama");
      await p.keyboard.press("Space");
      await p.click("[data-action=latin]");
      const glyph = await text();
      await p.evaluate(() =>
        document.addEventListener(
          "click",
          (e) => {
            if (e.target instanceof HTMLAnchorElement && e.target.download)
              e.preventDefault();
          },
          true,
        ),
      );
      await p.keyboard.type(".");
      await p.keyboard.press("Meta+s");
      await p.waitForFunction(() =>
        document
          .querySelector("#state")
          .textContent.includes("Download started"),
      );
      await action("new");
      await action("draft");
      assert.equal(await text(), glyph + ".");
      await action("new");
      await name("Clase 3");
      await p.keyboard.type("new");
      accept = false;
      await action("new");
      assert.equal(await text(), "new");
      accept = true;
      await action("new");
      assert.equal((await stored()).length, 3);
      await action("recent");
      await p.screenshot({
        path: "evidence/" + engine.name() + "-recents.png",
      });
      await p.click("#closeRecent");
      await recent("Saludo");
      assert.equal(await text(), "bix a beel!");
      const q = await page();
      await recent("Saludo", q);
      for (const [tab, str] of [
        [p, "X"],
        [q, "Y"],
      ]) {
        await tab.keyboard.press("Meta+End");
        await tab.keyboard.type(str);
        await waitBackup(tab);
      }
      const copies = (await stored()).filter((f) => f.name === "Saludo");
      assert.equal(copies.length, 2);
      assert.notDeepEqual(copies[0].content, copies[1].content);
      // Resume a snapshot in another tab while its original owner keeps typing.
      await recent("Clase 3", q);
      await recent("Clase 3", p);
      await q.keyboard.type("Owner");
      await waitBackup(q);
      await recent("Clase 3", p);
      await q.keyboard.type("More");
      await waitBackup(q);
      await p.keyboard.type("Other");
      await waitBackup(p);
      const branches = (await stored()).filter((f) => f.name === "Clase 3");
      assert.equal(branches.length, 2);
      assert(branches.some((f) => JSON.stringify(f.content).includes("More")));
      await p.keyboard.type("Z");
      const interrupted = await text();
      await p.reload();
      await p.waitForSelector(".tiptap:focus");
      await action("draft");
      assert.equal(await text(), interrupted);
      await action("new");
      await p.selectOption("#language", "es");
      await p.click('summary:text("Archivo")');
      await p.click("#recent");
      assert.equal(await p.textContent("#recentTitle"), "Documentos recientes");
      const remove = p.getByRole("button", { name: "Quitar Glifos" });
      accept = false;
      await remove.click();
      assert.equal(await remove.count(), 1);
      accept = true;
      await remove.click();
      assert.equal(await remove.count(), 0);
      await p.click("#closeRecent");
      await p.selectOption("#language", "en");
      await p.evaluate((data) => {
        localStorage.setItem(
          "pakal.draft.v1",
          JSON.stringify({ ...data, name: "Legacy" }),
        );
      }, data);
      await recent("Legacy");
      assert.equal(await text(), "bix a beel!");
      await p.evaluate(() => {
        Storage.prototype.setItem = () => {
          throw new DOMException("full", "QuotaExceededError");
        };
      });
      await p.keyboard.type("x");
      await p.waitForSelector("#notice:not(:empty)");
      assert.equal(await p.textContent("#state"), "Local backup failed");
      accept = false;
      await action("new");
      assert((await text()).includes("x"));
      assert.deepEqual(errors, []);
      console.log(engine.name(), "recovery passed");
    } finally {
      await b.close();
    }
  }
} finally {
  await server.close();
}
