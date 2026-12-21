import assert from "node:assert/strict";
export async function typography(p) {
  p.on("dialog", (d) => d.accept());
  await p.click('summary:text("Help")');
  await p.click("#specimen");
  const g = p.locator(".maya");
  assert.equal(await g.count(), 11);
  const sizes = await g.evaluateAll((gs) =>
    gs.map((e) => Math.round(parseFloat(getComputedStyle(e).fontSize) * 0.75)),
  );
  assert.deepEqual(sizes.slice(0, 8), [14, 21, 28, 42, 28, 28, 28, 60]);
  await p.screenshot({ path: "evidence/specimen.png" });
  await p.setInputFiles("#ttf", "../build/syllabary/r4/MayaWittenR4.ttf");
  await p.waitForFunction(
    () => document.querySelector("#font").textContent.includes("R4"),
    null,
    { timeout: 3000 },
  );
  const family = await g
    .first()
    .evaluate((e) => getComputedStyle(e).fontFamily);
  await p.setInputFiles("#ttf", "index.html");
  await p.waitForFunction(
    () => document.querySelector("#notice").textContent.includes("failed"),
    null,
    { timeout: 3000 },
  );
  assert.equal(
    await g.first().evaluate((e) => getComputedStyle(e).fontFamily),
    family,
  );
  console.log("typography passed");
}
