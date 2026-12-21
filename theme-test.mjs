import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const p = await browser.newPage({
    colorScheme: "light",
    viewport: { width: 1280, height: 900 },
  });
  await p.goto(process.argv[2] || "http://127.0.0.1:8787");
  const button = (name) => p.getByRole("button", { name });
  await button(/Switch to dark/).click();
  await p.reload();
  await button(/Switch to light/).waitFor();
  if (process.argv[2]) await button(/Try a sample/).click();
  else
    await p
      .locator("[type=file]")
      .first()
      .setInputFiles("test-output/portrait.jpg");
  await p.waitForFunction(() =>
    document.querySelector(".status")?.textContent.includes("automatically"),
  );
  await p.getByRole("switch").click();
  const pixels = () =>
    p.locator(".frame canvas").evaluate((c) => c.toDataURL());
  const original = await pixels();
  await button(/Face touch/).click();
  await p.getByRole("slider", { name: /Wrinkle/ }).press("End");
  await p.waitForTimeout(250);
  const after = await pixels();
  assert.notEqual(original === after, true);
  await p.screenshot({ path: "test-output/dark.png", fullPage: true });
  await button(/Switch to light/).click();
  assert.ok(after === (await pixels()));
  await button(/Face touch/).click();
  await p.waitForTimeout(150);
  assert.ok(original === (await pixels()));
  await p.setViewportSize({ width: 375, height: 810 });
  await button(/Switch to dark/).click();
  await button(/Face touch/).click();
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  console.log(
    "Theme, saved preference, smoothing, restore and mobile layout passed.",
  );
} finally {
  await browser.close();
}
