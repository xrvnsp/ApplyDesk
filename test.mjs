import { chromium } from "playwright";
import { mkdirSync, existsSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
mkdirSync("test-output", { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1360, height: 860 },
  });
  const btn = (name) => page.getByRole("button", { name, exact: true });
  page.setDefaultTimeout(8000);
  page.on("pageerror", console.error);
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 200));
  });
  page.on("response", (r) => {
    if (r.url().includes("api/remove"))
      console.log("Worker response", r.status());
  });
  const snap = async (name) => {
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        document.getAnimations().map((a) => a.finished.catch(() => {})),
      );
    });
    await page.screenshot({
      path: "test-output/" + name + ".png",
      fullPage: true,
    });
  };
  await page.goto("http://127.0.0.1:8787", { waitUntil: "networkidle" });
  await snap("home");
  await btn("4 photos").click();
  await btn("Try a sample").click();
  const ready = () =>
    page.waitForFunction(() => {
      let el = document.querySelector(".status");
      return el && el.textContent && !el.textContent.includes("…");
    });
  await ready();
  console.log(await page.locator(".status").innerText());
  await snap("editor");
  assert.equal(await page.locator(".selected .mini img").count(), 4);
  await page.locator("input[type=range]").nth(1).press("ArrowRight");
  await btn("Reset").click();
  for (const [choice, file] of [
    ["Download sheet", "sheet.jpg"],
    ["Sheet as PDF", "sheet.pdf"],
    ["Single photo", "single.jpg"],
  ]) {
    let download = page.waitForEvent("download");
    await btn(choice).click();
    await (await download).saveAs("test-output/" + file);
  }
  const print = await page.pdf({
    preferCSSPageSize: true,
    path: "test-output/print.pdf",
  });
  for (const b of [print, readFileSync("test-output/sheet.pdf")])
    console.log(b.toString("latin1").match(/MediaBox[^\]]+/)?.[0]);
  assert.match(print.toString("latin1"), /MediaBox\s*\[0 0 432 288/);
  assert.ok(print.length > 10000);
  await btn("8 photos").click();
  assert.equal(await page.locator(".selected .mini img").count(), 8);
  await btn("Preview sheet").click();
  await btn("Close").click();
  await btn("Start over").click();
  await page.setViewportSize({ width: 390, height: 844 });
  await snap("mobile");
  if (existsSync("test-output/portrait.jpg")) {
    await page
      .locator("input[type=file]")
      .first()
      .setInputFiles("test-output/portrait.jpg");
    await ready();
    console.log(await page.locator(".status").innerText());
    await snap("crop");
    await btn("Remove background").click();
    await ready();
    console.log(await page.locator(".status").innerText());
    await snap("removed");
    await btn("Restore background").click();
  }
} finally {
  await browser.close();
}
