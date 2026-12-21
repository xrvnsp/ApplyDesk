import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const p = await browser.newPage();
  p.on("pageerror", console.error);
  p.on("response", (r) => {
    if (r.url().includes("/api/remove"))
      console.log(r.status(), r.headers()["content-type"]);
  });
  await p.goto("https://3nethiran.pages.dev/", {
    waitUntil: "domcontentloaded",
  });
  console.log(await p.title());
  await p.getByText("Try a sample").click({ timeout: 6000 });
  await p.waitForFunction(
    () =>
      document.querySelector(".status")?.textContent.includes("automatically"),
    null,
    { timeout: 30000 },
  );
  const res = p.waitForResponse((r) => r.url().endsWith("/api/remove"));
  await p.getByText("Remove background", { exact: true }).click();
  const r = await res;
  await p.waitForFunction(
    () => !document.querySelector(".status").textContent.includes("…"),
  );
  const status = await p.locator(".status").innerText();
  console.log(status);
  assert.equal(r.status(), 200);
  assert.equal(status, "Background removed");
  await p.getByText("4 photos", { exact: true }).click();
  const download = p.waitForEvent("download");
  await p.getByText("Sheet as PDF").click();
  console.log((await download).suggestedFilename());
} finally {
  await browser.close();
}
