// Map the detector's original face landmarks into the current 700 × 900 crop.
export function softenLines(pixels, face, crop, strength) {
  const { width: w, height: h, data: d } = pixels;
  const scale = w / crop.w;
  const [left, right, nose, mouth] = face.map(({ x, y }) => [
    (x - crop.x) * scale,
    (y - crop.y) * scale,
  ]);
  const distance = Math.hypot(right[0] - left[0], right[1] - left[1]);
  if (distance < 10) return;
  const midX = (left[0] + right[0]) / 2,
    midY = (left[1] + right[1]) / 2;
  const radius = Math.round(Math.max(3, Math.min(22, distance * 0.058)));
  const stride = w + 1;
  // Integral images give local luminance and variance in constant time.
  const sum = new Float64Array(stride * (h + 1)),
    sq = new Float64Array(sum.length);
  for (let y = 0; y < h; y++) {
    let total = 0,
      totalSq = 0;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4,
        k = (y + 1) * stride + x + 1;
      const l = (d[i] + 2 * d[i + 1] + d[i + 2]) * 0.25;
      total += l;
      totalSq += l * l;
      sum[k] = sum[k - stride] + total;
      sq[k] = sq[k - stride] + totalSq;
    }
  }
  const clamp = (v) => Math.max(0, Math.min(1, v));
  function protect(x, y, point, rx, ry, offset = 0) {
    const u = (x - point[0]) / distance / rx,
      v = ((y - point[1]) / distance - offset) / ry;
    return clamp((u * u + v * v - 0.62) * 1.65);
  }
  const xEnd = Math.min(w - radius, Math.ceil(midX + distance * 1.22));
  const yEnd = Math.min(h - radius, Math.ceil(midY + distance * 1.53));
  const area = (2 * radius + 1) ** 2;
  for (
    let y = Math.max(radius, Math.floor(midY - distance * 1.16));
    y < yEnd;
    y++
  ) {
    for (
      let x = Math.max(radius, Math.floor(midX - distance * 1.22));
      x < xEnd;
      x++
    ) {
      const i = (y * w + x) * 4;
      if (d[i + 3] < 250) continue;
      const u = (x - midX) / (distance * 1.18),
        v = (y - midY - distance * 0.18) / (distance * 1.32);
      let mask = clamp((1 - u * u - v * v) * 4);
      if (!mask) continue;
      mask *=
        protect(x, y, left, 0.42, 0.27, -0.085) *
        protect(x, y, right, 0.42, 0.27, -0.085);
      mask *=
        protect(x, y, nose, 0.29, 0.18, 0.04) *
        protect(x, y, mouth, 0.54, 0.235);
      if (!mask) continue;
      const a = (y - radius) * stride + x - radius,
        b = a + 2 * radius + 1,
        c = a + (2 * radius + 1) * stride,
        e = c + 2 * radius + 1;
      const mean = (sum[e] - sum[c] - sum[b] + sum[a]) / area;
      const variance = Math.max(
        0,
        (sq[e] - sq[c] - sq[b] + sq[a]) / area - mean * mean,
      );
      const diff = mean - (d[i] + 2 * d[i + 1] + d[i + 2]) * 0.25;
      // Lift fine dark creases more than highlights. Fade near hard edges.
      const shift =
        (diff * mask * (strength / 100) * (diff > 0 ? 0.93 : 0.56)) /
        (1 + variance / 540 + (diff * diff) / 2600);
      for (let j = i; j < i + 3; j++) d[j] += shift;
    }
  }
}
