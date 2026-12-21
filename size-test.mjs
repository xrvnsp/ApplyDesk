import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { stat, readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(9000);
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const tab = (name) => p.getByRole("tab", { name }).click();
  const panel = p.getByRole("tabpanel");
  async function check(action, n, ext, dimensions) {
    const wait = p.waitForEvent("download");
    await action();
    const path = "test-output/size-" + n + "." + ext;
    await (await wait).saveAs(path);
    const bytes = (await stat(path)).size;
    assert.equal(bytes, n);
    if (ext === "pdf") {
      const info = execFileSync("pdfinfo", [path], { encoding: "utf8" });
      assert.match(info, /Pages:\s+1/);
      execFileSync("pdftoppm", [
        "-singlefile",
        "-scale-to",
        "120",
        "-png",
        path,
        "test-output/verify-pdf",
      ]);
    } else {
      const data = (await readFile(path)).toString("base64");
      const dims = await p.evaluate(async (b) => {
        const img = new Image();
        img.src = "data:image/jpeg;base64," + b;
        await img.decode();
        return [img.width, img.height];
      }, data);
      assert.deepEqual(dims, dimensions);
    }
    console.log("Decoded", ext, bytes);
  }
  const get = () => p.getByRole("link", { name: /Download/ }).click();
  const amount = panel.getByLabel("Target size");
  await p.goto(process.argv[2] || "http://127.0.0.1:8787");
  await click("Try a sample");
  await p.waitForFunction(() =>
    document.querySelector(".status")?.textContent.includes("automatically"),
  );
  await p.locator("summary").click();
  await panel.getByLabel("File size").selectOption("exact");
  await amount.fill("42");
  await check(() => click("Single photo"), 42000, "jpg", [700, 900]);
  await amount.fill("0");
  for (const count of [4, 8]) {
    await click(count + " photos");
    const download = p.waitForEvent("download");
    await click("Download sheet");
    const d = await download;
    assert.equal(d.suggestedFilename(), "ApplyDesk-" + count + "-photos.jpg");
    const path = await d.path();
    const bytes = (await readFile(path)).toString("base64");
    assert.deepEqual(
      await p.evaluate(async (b) => {
        const img = new Image();
        img.src = "data:image/jpeg;base64," + b;
        await img.decode();
        return [img.width, img.height];
      }, bytes),
      [3048, 2032],
    );
    const pdf = p.waitForEvent("download");
    await click("Sheet as PDF");
    const info = execFileSync("pdfinfo", [await (await pdf).path()], {
      encoding: "utf8",
    });
    assert.match(info, /432 x 288 pts/);
    console.log(count + "-photo sheet JPG and PDF verified");
  }
  await tab("Image cropper");
  await panel.getByLabel("Width (px)").fill("330");
  await panel.getByLabel("Height (px)").fill("410");
  await panel.getByLabel("Output").selectOption("jpg");
  await panel.getByLabel("File size").selectOption("exact");
  await amount.fill("37");
  await click("Crop image");
  await check(get, 37000, "jpg", [330, 410]);
  await tab("Image compressor");
  await amount.fill("63");
  await panel.getByLabel("Unit").selectOption("1024");
  await click("Compress image");
  await check(get, 64512, "jpg", [700, 900]);
  await panel.getByLabel("File size").selectOption("max");
  await amount.fill("37");
  await click("Compress image");
  const job = p.waitForEvent("download");
  await get();
  const bytes = (await stat(await (await job).path())).size;
  assert.ok(bytes <= 37 * 1024);
  console.log("Maximum KiB verified", bytes);
  await tab("Image resizer");
  await panel.getByLabel("Output").selectOption("jpg");
  await panel.getByLabel("File size").selectOption("exact");
  await amount.fill("85");
  await click("2× upscale");
  await check(get, 85000, "jpg", [1400, 1800]);
  await p.setViewportSize({ width: 375, height: 820 });
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await tab("PDF compressor");
  await panel
    .locator("input[type=file]")
    .setInputFiles("test-output/sheet.pdf");
  await amount.fill("23");
  await click("Compress PDF");
  await check(get, 23000, "pdf");
  await amount.fill("200");
  await click("Compress PDF");
  await check(get, 200000, "pdf");
  await p.screenshot({ path: "test-output/pdf-size.png", fullPage: true });
  await amount.fill("1");
  await click("Compress PDF");
  await panel.locator(".problem").waitFor();
  console.log("Too-small target rejected");
} finally {
  await browser.close();
}
