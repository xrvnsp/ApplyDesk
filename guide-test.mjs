import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1250, height: 650 },
  });
  await page.goto(process.argv[2] || "http://127.0.0.1:8787");
  await page.getByText("Try a sample").click();
  await page.waitForFunction(() =>
    document.querySelector(".status")?.textContent.includes("automatically"),
  );
  const guides = page.getByRole("switch");
  const frame = page.locator(".frame");
  const zoom = () =>
    page
      .locator("input[type=range]")
      .first()
      .evaluate((el) => el.valueAsNumber);
  const getSheet = async () => {
    const download = page.waitForEvent("download");
    await page.getByText("Download sheet").click();
    return readFile(await (await download).path());
  };
  for (const n of [4, 8]) {
    await page.getByText(n + " photos", { exact: true }).click();
    const before = await getSheet();
    await guides.click();
    assert.equal(await page.locator(".guide").count(), 0);
    assert.ok(before.equals(await getSheet()));
    await guides.click();
    assert.equal(await page.locator(".guide").count(), 1);
  }
  await frame.hover({ position: { x: 65, y: 90 } });
  const scroll = await page.evaluate(() => scrollY),
    start = await zoom();
  await page.mouse.wheel(0, -120);
  await page.waitForFunction(
    (z) => document.querySelector("input[type=range]").valueAsNumber > z,
    start,
  );
  assert.equal(await page.evaluate(() => scrollY), scroll);
  await page.mouse.wheel(0, 120);
  await page.waitForFunction(
    (z) =>
      Math.abs(document.querySelector("input[type=range]").valueAsNumber - z) <
      0.011,
    start,
  );
  assert.equal(await page.evaluate(() => scrollY), scroll);
  await guides.click();
  await page.reload();
  await page.getByText("Try a sample").click();
  assert.equal(await guides.getAttribute("aria-checked"), "false");
  console.log(
    "Passed both layouts, JPEG equality, zoom in/out, scroll and saved preference.",
  );
} finally {
  await browser.close();
}
