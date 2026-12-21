import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { geometry } from "./enhance.js";
const { face } = geometry(
  {
    face: [
      { x: 100, y: 120 },
      { x: 210, y: 144 },
    ],
    level: true,
  },
  { x: 0, y: 0, w: 350, h: 450 },
);
assert.ok(Math.abs(face[0].y - face[1].y) < 0.01);
const browser = await chromium.launch();
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(12000);
  p.on("pageerror", console.log);
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 200));
  });
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.goto(process.argv[2] || "http://127.0.0.1:8787");
  await click("Try a sample");
  await p.waitForFunction(() =>
    document.querySelector(".status")?.textContent.includes("automatically"),
  );
  await click("Auto enhance");
  await p.keyboard.press("Control+z");
  assert.equal(
    await p.getByText("Auto enhance").getAttribute("aria-pressed"),
    "false",
  );
  await p.keyboard.press("Control+y");
  assert.equal(
    await p.getByText("Auto enhance").getAttribute("aria-pressed"),
    "true",
  );
  await click("Auto straighten");
  await p.getByRole("slider", { name: /Sharpen/ }).press("End");
  await p.keyboard.press("4");
  assert.equal(await p.locator(".selected img").count(), 4);
  const get = async () => {
    const link = p.getByRole("link", { name: /Download/ });
    const job = p.waitForEvent("download");
    await link.click();
    return readFile(await (await job).path());
  };
  const tab = async (name) => p.getByRole("tab", { name, exact: true }).click();
  await tab("Image cropper");
  const panel = p.locator("#panel-crop");
  await panel.locator("select").first().selectOption("1");
  await p.screenshot({ path: "test-output/cropper.png", fullPage: true });
  await click("Crop image");
  const cropped = await get();
  assert.equal(cropped.readUInt32BE(16), 630);
  assert.equal(cropped.readUInt32BE(20), 630);
  await tab("Image compressor");
  await click("50 KB");
  await click("Compress image");
  const jpg = await get();
  assert.ok(jpg.length <= 50000);
  console.log("JPG bytes", jpg.length);

  await tab("Image resizer");
  await click("2× upscale");
  await p.getByText("2× upscale complete").waitFor();
  const png = await get();
  assert.equal(png.readUInt32BE(16), 1400);
  assert.equal(png.readUInt32BE(20), 1800);
  console.log("2x PNG verified");

  await tab("Image cropper");
  assert.equal(await p.getByRole("link", { name: /Download/ }).count(), 1);
  await p.setViewportSize({ width: 375, height: 820 });
  await p.screenshot({
    path: "test-output/cropper-mobile.png",
    fullPage: true,
  });
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await tab("PDF compressor");
  await p
    .locator("#panel-pdf input[type=file]")
    .setInputFiles("test-output/sheet.pdf");
  await click("Compress PDF");
  const pdf = await get();
  assert.ok(pdf.length < (await stat("test-output/sheet.pdf")).size);
  console.log("Compressed PDF bytes", pdf.length);

  await tab("Passport photo");
  await p.keyboard.press("?");
  await p.getByText("Save sheet PDF").waitFor();
  console.log("Shortcuts and adjustments passed");
} finally {
  await browser.close();
}
