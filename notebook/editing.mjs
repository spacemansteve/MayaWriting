import assert from "node:assert/strict";
export async function edit(p) {
  const k = p.keyboard,
    press = (x) => k.press(x);
  const sign = String.fromCodePoint(0x15534),
    raw = sign + sign;
  await p.click(".tiptap");
  await k.insertText("¡Árbol  Ch’ol 😄");
  await p.evaluate((s) => {
    const d = new DataTransfer();
    d.setData("text/plain", s);
    document.activeElement.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: d, bubbles: true }),
    );
  }, raw);
  const g = p.locator(".maya");
  assert.equal(await g.count(), 2);
  await press("Backspace");
  assert.equal(await g.count(), 1);
  await press("Meta+z");
  assert.equal(await g.count(), 2);
  await g.first().click();
  await p.click('summary:text("Maya")');
  await p.click("#ochre");
  assert.equal(
    await g.first().evaluate((e) => e.style.color),
    "rgb(134, 59, 39)",
  );
  assert.equal(await g.last().evaluate((e) => e.style.color), "var(--ink)");
  await press("ArrowRight");
  await press("Delete");
  assert.equal(await g.count(), 1);
  await press("Meta+z");
  await press("Shift+ArrowRight");
  await press("Meta+a");
  await p.fill("#size", "22");
  await p.press("#size", "Enter");
  await p.locator("#size").blur();
  assert.equal(await g.last().evaluate((e) => e.style.fontSize), "22pt");
  await p.focus(".tiptap");
  await press("Meta+a");
  await press("Meta+c");
  assert.equal(
    await p.evaluate(() => navigator.clipboard.readText()),
    "¡Árbol  Ch’ol 😄" + raw,
  );
  await press("ArrowRight");
  await press("Meta+v");
  assert.equal(await g.count(), 4);
  assert.equal(
    await g.nth(2).evaluate((e) => e.style.color),
    "rgb(134, 59, 39)",
  );
  await g.first().click();
  await press("Meta+c");
  await press("ArrowRight");
  await press("Meta+v");
  assert.equal(await g.count(), 5);
  assert.equal(
    await g.nth(1).evaluate((e) => e.style.color),
    "rgb(134, 59, 39)",
  );
  await g.nth(1).click();
  await p.click('summary:text("Maya")');
  await p.click("#reset");
  assert.equal(
    await g.first().evaluate((e) => e.style.color),
    "rgb(134, 59, 39)",
  );
  console.log("editing passed");
}
