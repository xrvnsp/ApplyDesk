import { bestJPEG, SizeError } from "./target";
import { canvas } from "./photo";
export function encode(c, type, quality) {
  return new Promise((resolve, reject) =>
    c.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(Error("Could not encode the image.")),
      type,
      quality,
    ),
  );
}
export async function resize(source, w, h, limit, png) {
  if (
    !Number.isInteger(w) ||
    !Number.isInteger(h) ||
    w < 1 ||
    h < 1 ||
    w * h > 16000000 ||
    w > 8192 ||
    h > 8192
  )
    throw Error(
      "Choose whole pixel dimensions up to 8,192 per side and 16 megapixels total.",
    );
  const c = canvas(w, h),
    ctx = c.getContext("2d");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  if (!png) {
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(source, 0, 0, w, h);
  if (png) return encode(c, "image/png");
  if (!limit) return encode(c, "image/jpeg", 0.96);
  return bestJPEG(c, limit, encode);
}
export async function compressPDF(file, quality, progress, signal, limit = 0) {
  const [lib, worker, { jsPDF }] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
    import("jspdf"),
  ]);
  lib.GlobalWorkerOptions.workerSrc = worker.default;
  const task = lib.getDocument({
    data: await file.arrayBuffer(),
    isEvalSupported: false,
    useSystemFonts: true,
  });
  try {
    const doc = await task.promise;
    if (doc.numPages > 100)
      throw Error("Choose a PDF with 100 pages or fewer.");
    async function render(dpi, q, pass) {
      let output;

      for (let i = 1; i <= doc.numPages; i++) {
        signal.throwIfAborted();
        progress(pass + "Page " + i + " of " + doc.numPages + "…");
        const page = await doc.getPage(i),
          size = page.getViewport({ scale: 1 });
        const { width: w, height: h } = size;
        if (Math.max(w, h) > 14400)
          throw Error("This page is too large to export safely.");
        const view = page.getViewport({
          scale: Math.min(
            dpi / 72,
            3600 / Math.max(w, h),
            Math.sqrt(7000000 / (w * h)),
          ),
        });
        const c = canvas(Math.ceil(view.width), Math.ceil(view.height));
        await page.render({
          canvasContext: c.getContext("2d"),
          viewport: view,
          background: "white",
        }).promise;
        const orientation = w > h ? "landscape" : "portrait";
        if (!output)
          output = new jsPDF({
            unit: "pt",
            format: [w, h],
            orientation,
            compress: true,
          });
        else output.addPage([w, h], orientation);
        const blob = await encode(c, "image/jpeg", q);
        output.addImage(
          new Uint8Array(await blob.arrayBuffer()),
          "JPEG",
          0,
          0,
          w,
          h,
          "page" + i,
        );
        c.width = 1;
        page.cleanup();
      }

      return output.output("blob");
    }
    const [dpi, q] = [
      [96, 0.5],
      [135, 0.7],
      [180, 0.84],
      [240, 0.95],
    ][quality];
    if (!limit) return render(dpi, q, "");
    let best,
      low = 0,
      high = 1;
    for (let i = 0; i < 7; i++) {
      const f = i === 0 ? 1 : i === 1 ? 0 : (low + high) / 2;
      const b = await render(
        Math.round(48 + (dpi - 48) * f),
        0.15 + (q - 0.15) * f,
        "Pass " + (i + 1) + " · ",
      );
      if (b.size <= limit) {
        if (!best || best.size < b.size) best = b;
        if (i === 0 || b.size >= limit * 0.99) break;
        low = f;
      } else {
        if (i === 1)
          throw new SizeError(
            "Even at 48 dpi this PDF needs " +
              Math.ceil(b.size / 1000) +
              " KB. Increase the target or use fewer pages.",
          );
        high = f;
      }
    }
    if (!best) throw new SizeError("Try a larger PDF target.");
    return best;
  } finally {
    await task.destroy();
  }
}
