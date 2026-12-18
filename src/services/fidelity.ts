// Checks that an AI replica still looks like the user's real object, on the phone, for free.
// Two scores from 0 to 1: colour (do the main colours match?) and silhouette (does the outline match?).
// Pure functions work on RGBA pixel arrays so they can be tested without a browser.

export interface Rgba {
  data: Uint8ClampedArray | Uint8Array;
  width: number;
  height: number;
}

export interface Fidelity {
  colour: number;
  silhouette: number;
  pass: boolean;
}

export const THRESHOLDS = { colour: 0.6, silhouette: 0.5 };

export function alphaBounds(img: Rgba, threshold = 12): { x: number; y: number; w: number; h: number } | null {
  let x0 = img.width, y0 = img.height, x1 = -1, y1 = -1;
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      if (img.data[(y * img.width + x) * 4 + 3] > threshold) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** The object's outline, scaled to fit an n × n grid (keeping its proportions), as coverage 0–1. */
export function maskGrid(img: Rgba, n = 48): Float32Array {
  const out = new Float32Array(n * n);
  const b = alphaBounds(img);
  if (!b) return out;
  const scale = Math.max(b.w, b.h) / n;
  const ox = (n - b.w / scale) / 2;
  const oy = (n - b.h / scale) / 2;
  for (let gy = 0; gy < n; gy++) {
    for (let gx = 0; gx < n; gx++) {
      const sx = Math.floor(b.x + (gx - ox + 0.5) * scale);
      const sy = Math.floor(b.y + (gy - oy + 0.5) * scale);
      if (sx < b.x || sy < b.y || sx >= b.x + b.w || sy >= b.y + b.h) continue;
      out[gy * n + gx] = img.data[(sy * img.width + sx) * 4 + 3] / 255;
    }
  }
  return out;
}

export function iou(a: Float32Array, b: Float32Array): number {
  let inter = 0, uni = 0;
  for (let i = 0; i < a.length; i++) {
    inter += Math.min(a[i], b[i]);
    uni += Math.max(a[i], b[i]);
  }
  return uni === 0 ? 0 : inter / uni;
}

type Lab = [number, number, number];

function toLab(r: number, g: number, b: number): Lab {
  const lin = (v: number) => {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const R = lin(r), G = lin(g), B = lin(b);
  const X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047;
  const Y = 0.2126 * R + 0.7152 * G + 0.0722 * B;
  const Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}

const dist = (a: Lab, b: Lab) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Main colours (k-means in Lab) of the visible pixels, with how much of the object each covers. */
export function palette(img: Rgba, k = 4): { colour: Lab; weight: number }[] {
  const pts: Lab[] = [];
  const step = Math.max(1, Math.floor(Math.sqrt((img.width * img.height) / 4000)));
  for (let y = 0; y < img.height; y += step) {
    for (let x = 0; x < img.width; x += step) {
      const i = (y * img.width + x) * 4;
      if (img.data[i + 3] > 128) pts.push(toLab(img.data[i], img.data[i + 1], img.data[i + 2]));
    }
  }
  if (pts.length === 0) return [];
  const centres: Lab[] = [];
  for (let c = 0; c < k; c++) centres.push(pts[Math.floor(((c + 0.5) / k) * pts.length)]);
  const assign = new Array(pts.length).fill(0);
  for (let iter = 0; iter < 8; iter++) {
    for (let i = 0; i < pts.length; i++) {
      let best = 0;
      for (let c = 1; c < k; c++) if (dist(pts[i], centres[c]) < dist(pts[i], centres[best])) best = c;
      assign[i] = best;
    }
    for (let c = 0; c < k; c++) {
      const mine = pts.filter((_, i) => assign[i] === c);
      if (mine.length) centres[c] = [0, 1, 2].map((d) => mine.reduce((s, p) => s + p[d], 0) / mine.length) as Lab;
    }
  }
  return centres.map((colour, c) => ({ colour, weight: assign.filter((a) => a === c).length / pts.length }));
}

/** 1 = same main colours, 0 = completely different (average colour difference of 40 or more). */
export function colourMatch(a: Rgba, b: Rgba): number {
  const pa = palette(a), pb = palette(b);
  if (!pa.length || !pb.length) return 0;
  const side = (from: typeof pa, to: typeof pb) => from.reduce((s, p) => s + p.weight * Math.min(...to.map((q) => dist(p.colour, q.colour))), 0);
  const d = (side(pa, pb) + side(pb, pa)) / 2;
  return Math.max(0, Math.min(1, 1 - d / 40));
}

export function checkFidelity(original: Rgba, replica: Rgba): Fidelity {
  const colour = colourMatch(original, replica);
  const silhouette = iou(maskGrid(original), maskGrid(replica));
  return { colour, silhouette, pass: colour >= THRESHOLDS.colour && silhouette >= THRESHOLDS.silhouette };
}

// ---------- browser helpers ----------

export async function rgbaFromBlob(blob: Blob, max = 256): Promise<Rgba> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * s));
    const h = Math.max(1, Math.round(img.naturalHeight * s));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (!ctx) throw new Error('canvas');
    ctx.drawImage(img, 0, 0, w, h);
    return { data: ctx.getImageData(0, 0, w, h).data, width: w, height: h };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Cuts away the empty transparent border so the object's real proportions drive its size in a room. */
export async function trimTransparent(blob: Blob): Promise<{ blob: Blob; width: number; height: number }> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const ctx = c.getContext('2d');
    if (!ctx) throw new Error('canvas');
    ctx.drawImage(img, 0, 0);
    const b = alphaBounds({ data: ctx.getImageData(0, 0, c.width, c.height).data, width: c.width, height: c.height });
    if (!b) return { blob, width: c.width, height: c.height };
    const pad = 4;
    const x = Math.max(0, b.x - pad), y = Math.max(0, b.y - pad);
    const w = Math.min(c.width - x, b.w + pad * 2), h = Math.min(c.height - y, b.h + pad * 2);
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    out.getContext('2d')?.drawImage(c, x, y, w, h, 0, 0, w, h);
    const trimmed = await new Promise<Blob | null>((r) => out.toBlob(r, 'image/png'));
    return { blob: trimmed ?? blob, width: w, height: h };
  } finally {
    URL.revokeObjectURL(url);
  }
}
