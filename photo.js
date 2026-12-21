import { bestJPEG, fitSize } from "./target";
import { geometry, enhance } from "./enhance";
import { softenLines } from "./retouch";
export function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
export function cropBox(img, p) {
  const w = Math.min(img.width, (img.height * 7) / 9) / p.zoom,
    h = (w * 9) / 7;
  const x = Math.max(0, Math.min(img.width - w, p.x - w / 2)),
    y = Math.max(0, Math.min(img.height - h, p.y - h / 2));
  return { x, y, w, h };
}
export function portrait(img, p, cut) {
  const c = canvas(700, 900),
    ctx = c.getContext("2d");
  const { x, y, w, h } = cropBox(img, p);
  ctx.imageSmoothingQuality = "high";
  const { angle, scale, face } = geometry(p, { x, y, w, h });
  if (cut) ctx.drawImage(cut, 0, 0, 700, 900);
  else {
    ctx.save();
    ctx.translate(350, 450);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.drawImage(img, x, y, w, h, -350, -450, 700, 900);
    ctx.restore();
  }
  if (p.brightness || p.contrast || p.touchup || p.auto || p.sharp) {
    const pixels = ctx.getImageData(0, 0, 700, 900),
      d = pixels.data;
    enhance(d, p.auto, p.sharp);
    if (p.touchup && face) softenLines(pixels, face, { x, y, w, h }, p.touchup);
    if (p.brightness || p.contrast)
      for (let i = 0; i < d.length; i += 4)
        for (let j = i; j < i + 3; j++)
          d[j] = (d[j] - 128) * (1 + p.contrast / 100) + 128 + p.brightness * 2;
    ctx.putImageData(pixels, 0, 0);
  }
  ctx.globalCompositeOperation = "destination-over";
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 700, 900);
  return c;
}
export function sheet(photo, count, c = document.createElement("canvas")) {
  // 20 pixels/mm, exactly 508 dpi. Keep the left half for a four-copy job.
  c.width = 3048;
  c.height = 2032;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, c.width, c.height);
  const columns = count / 2;
  for (let row = 0; row < 2; row++)
    for (let col = 0; col < columns; col++)
      ctx.drawImage(photo, 64 + 740 * col, 96 + 940 * row);
  return c;
}

function downloadBlob(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  return blob.size;
}
export async function jpg(c, name, limit = 0, exact = false) {
  const blob = limit
      ? await bestJPEG(c, limit, (image, type, q) => jpeg(image, q))
      : await jpeg(c, 1),
    bytes = new Uint8Array(await blob.arrayBuffer());
  if (String.fromCharCode(...bytes.slice(6, 10)) === "JFIF")
    bytes.set([1, 1, 252, 1, 252], 13);
  return downloadBlob(
    await fitSize(new Blob([bytes], { type: "image/jpeg" }), limit, exact),
    name + ".jpg",
  );
}
export function jpeg(c, quality = 0.97) {
  return new Promise((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(Error())), "image/jpeg", quality),
  );
}
export async function pdf(c, name) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: [152.4, 101.6],
  });
  doc.addImage(
    c.toDataURL("image/png"),
    "PNG",
    0,
    0,
    152.4,
    101.6,
    undefined,
    "FAST",
  );
  return downloadBlob(doc.output("blob"), name + ".pdf");
}
let vision, detector, segmenter;
function models() {
  return (vision ??= import("@mediapipe/tasks-vision").then(async (m) => ({
    ...m,
    files: await m.FilesetResolver.forVisionTasks("/wasm"),
  })));
}
export async function detect(img) {
  const m = await models();
  detector ??= await m.FaceDetector.createFromOptions(m.files, {
    baseOptions: { modelAssetPath: "/face.tflite" },
    minDetectionConfidence: 0.45,
  });
  const scale = Math.min(1, 900 / Math.max(img.width, img.height)),
    small = canvas(
      Math.round(img.width * scale),
      Math.round(img.height * scale),
    );
  small.getContext("2d").drawImage(img, 0, 0, small.width, small.height);
  const faces = detector.detect(small).detections;
  if (faces.length !== 1) return null;
  const f = faces[0].boundingBox;
  return {
    face:
      faces[0].keypoints?.length >= 4
        ? faces[0].keypoints.slice(0, 4).map((point) => ({
            x: point.x * img.width,
            y: point.y * img.height,
          }))
        : null,
    x: (f.originX + f.width / 2) / scale,
    y: (f.originY + f.height * 0.44) / scale,
    zoom: Math.min(
      8,
      Math.max(
        1,
        (Math.min(img.height, (img.width * 9) / 7) * scale * 0.46) / f.height,
      ),
    ),
  };
}
async function localCut(c) {
  const m = await models();
  segmenter ??= await m.ImageSegmenter.createFromOptions(m.files, {
    baseOptions: { modelAssetPath: "/selfie.tflite" },
    outputConfidenceMasks: true,
  });
  const result = segmenter.segment(c);
  try {
    const mask = result.confidenceMasks[0],
      alpha = mask.getAsFloat32Array();
    const layer = canvas(mask.width, mask.height),
      ctx = layer.getContext("2d"),
      data = ctx.createImageData(mask.width, mask.height);
    for (let i = 0; i < alpha.length; i++)
      data.data[i * 4 + 3] = (alpha[i] - 0.2) * 425;
    ctx.putImageData(data, 0, 0);
    const out = canvas(700, 900),
      o = out.getContext("2d");
    o.drawImage(c, 0, 0);
    o.globalCompositeOperation = "destination-in";
    o.drawImage(layer, 0, 0, 700, 900);
    return out;
  } finally {
    result.close();
  }
}
export async function remove(c) {
  try {
    const res = await fetch("/api/remove", {
      method: "POST",
      body: await jpeg(c),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok || !res.headers.get("content-type")?.startsWith("image/png"))
      throw Error();
    const image = await createImageBitmap(await res.blob());
    const t = canvas(70, 90),
      ctx = t.getContext("2d");
    ctx.drawImage(image, 0, 0, 70, 90);
    const px = ctx.getImageData(0, 0, 70, 90).data;
    if (
      !px.some((v, i) => i % 4 === 3 && v < 100) ||
      !px.some((v, i) => i % 4 === 3 && v > 200)
    )
      throw Error();
    return { image, local: false };
  } catch {
    return { image: await localCut(c), local: true };
  }
}
