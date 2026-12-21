export class SizeError extends Error {}
export function byteTarget(settings) {
  if (settings.mode === "auto") return 0;
  const n = Math.round(Number(settings.amount) * settings.unit);
  if (!Number.isFinite(n) || n < 1000 || n > 50000000)
    throw new SizeError("Choose a target from 1,000 to 50,000,000 bytes.");
  return n;
}
export const describe = (n) => n.toLocaleString("en-US") + " bytes";
export function verifySize(blob, bytes, exact) {
  if (!bytes) return blob;
  if (blob.size > bytes)
    throw new SizeError(
      "This target is too small. Increase the size or reduce the dimensions.",
    );
  if (exact && blob.size !== bytes)
    throw new SizeError(
      "The exact size could not be verified. Try a larger target.",
    );
  return blob;
}
// Only use on fresh Canvas JPEGs or fresh jsPDF outputs, never on signed originals.
export async function fitSize(blob, bytes, exact) {
  if (!exact || !bytes || blob.size >= bytes)
    return verifySize(blob, bytes, exact);
  const gap = bytes - blob.size;
  const parts = [];
  if (blob.type === "image/jpeg") {
    const end = blob.size - 2;
    const marker = new Uint8Array(await blob.slice(end).arrayBuffer());
    if (marker[0] !== 255 || marker[1] !== 217)
      throw new SizeError("Unable to verify this JPEG.");
    parts.push(blob.slice(0, end));
    // JPEG comment segments are limited to 65,533 payload bytes.
    let left = gap;
    while (left >= 4) {
      const len = Math.min(left, 65537),
        segment = new Uint8Array(len);
      segment.set([255, 254, (len - 2) >> 8, (len - 2) & 255]);
      segment.fill(32, 4);
      parts.push(segment);
      left -= len;
    }
    if (left) parts.push(new Uint8Array(left).fill(255));
    parts.push(marker);
  } else if (blob.type === "application/pdf") {
    // Whitespace before the final startxref preserves all object and xref offsets.
    const tail = await blob.slice(-1024).text();
    const start = tail.lastIndexOf("startxref");
    if (start < 0) throw new SizeError("Unable to verify the PDF trailer.");
    const offset = blob.size - (tail.length - start);
    const spaces = new Uint8Array(gap).fill(32);
    for (let i = 79; i < gap; i += 80) spaces[i] = 10;
    parts.push(blob.slice(0, offset), spaces, blob.slice(offset));
  } else throw new SizeError("Choose JPG or PDF for exact sizing.");
  return verifySize(new Blob(parts, { type: blob.type }), bytes, true);
}
export async function bestJPEG(c, bytes, encode) {
  let best,
    low = 0,
    high = 100;
  while (low <= high) {
    const q = Math.floor((low + high) / 2),
      blob = await encode(c, "image/jpeg", q / 100);
    if (blob.size <= bytes) {
      best = blob;
      low = q + 1;
    } else high = q - 1;
  }
  if (!best)
    throw new SizeError(
      "This JPG cannot fit at these dimensions. Reduce the pixel size or increase the target.",
    );
  return best;
}
