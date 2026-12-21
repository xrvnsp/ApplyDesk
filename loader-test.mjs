import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(8000);
  // Hold only the test browser's encoder callback to observe transient feedback.
  await p.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (done, ...args) {
      return original.call(
        this,
        (b) => setTimeout(() => done(b), 1000),
        ...args,
      );
    };
  });
  await p.goto((process.argv[2] || "http://127.0.0.1:8787") + "/#resize");
  await p
    .locator("#panel-resize input[type=file]")
    .setInputFiles("test-output/single.jpg");
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await click("4× upscale");
  const panel = p.locator("#panel-resize");
  await panel.locator(".working").waitFor();
  assert.ok(await panel.getByText("4× upscale").isDisabled());
  await p.screenshot({ path: "test-output/working.png" });
  await panel.getByText("4× upscale complete").waitFor();
  assert.ok(
    (await panel.locator(".ready").innerText()).includes("2800 × 3600"),
  );
  await p.screenshot({ path: "test-output/finished.png" });
  const width = panel.getByLabel("Width (px)");
  await width.fill("9900");
  await click("Resize image");
  await panel.locator(".problem").waitFor();
  assert.equal(await panel.getByRole("link").count(), 0);
  await width.fill("350");
  await click("Resize image");
  await panel.getByText("Resize complete").waitFor();
  console.log("Passed 4x loading, completion, error, and manual retry");
} finally {
  await browser.close();
}
