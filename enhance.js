// Level the eyes around the crop center. Enlarge just enough to cover corners.
export function geometry(p, box) {
  if (!p.level || !p.face) return { angle: 0, scale: 1, face: p.face };
  const [a, b] = p.face;
  const angle = -Math.atan((b.y - a.y) / (b.x - a.x || 0.001));
  const sin = Math.sin(angle),
    cos = Math.cos(angle);
  const scale = cos + (Math.abs(sin) * 9) / 7;
  const cx = box.x + box.w / 2,
    cy = box.y + box.h / 2;
  return {
    angle,
    scale,
    face: p.face.map(({ x, y }) => ({
      x: cx + scale * ((x - cx) * cos - (y - cy) * sin),
      y: cy + scale * ((x - cx) * sin + (y - cy) * cos),
    })),
  };
}
export function enhance(d, auto, sharp) {
  if (auto) {
    const hist = new Uint32Array(256);
    let n = 0;
    for (let i = 0; i < d.length; i += 16) {
      if (d[i + 3] < 245) continue;
      hist[(d[i] + 2 * d[i + 1] + d[i + 2]) >> 2]++;
      n++;
    }
    function percentile(f) {
      let sum = 0;
      for (let i = 0; i < 256; i++) {
        sum += hist[i];
        if (sum >= n * f) return i;
      }
      return 255;
    }
    const low = percentile(0.015),
      high = percentile(0.985);
    const gain = Math.min(1.22, Math.max(1, 240 / Math.max(1, high - low)));
    const lift = Math.max(-10, Math.min(21, 127 - (low + high) * 0.5));
    for (let i = 0; i < d.length; i += 4) {
      const lum = (d[i] + 2 * d[i + 1] + d[i + 2]) / 4;
      const delta =
        ((lum - 128) * (gain - 1) + lift) *
        Math.min(1, lum / 28, (255 - lum) / 28);
      for (let j = i; j < i + 3; j++) d[j] += delta;
    }
  }
  if (sharp) {
    const src = new Uint8ClampedArray(d);
    const stride = 700 * 4;
    for (let y = 1; y < 899; y++)
      for (let x = 1; x < 699; x++) {
        const i = y * stride + x * 4;
        if (
          src[i + 3] < 255 ||
          src[i - stride + 3] < 255 ||
          src[i + stride + 3] < 255
        )
          continue;
        for (let k = i; k < i + 3; k++) {
          const edge =
            src[k] -
            (src[k - 4] + src[k + 4] + src[k - stride] + src[k + stride]) / 4;
          d[k] += Math.max(-22, Math.min(22, (edge * sharp) / 45));
        }
      }
  }
}
