// Photo handling that runs entirely on the device.
// Re-encoding through a canvas also strips hidden metadata (EXIF, GPS location).

export interface LoadedImage {
  el: HTMLImageElement;
  width: number;
  height: number;
  url: string; // object URL; call release() when done
  release: () => void;
}

export interface EncodedImage {
  blob: Blob;
  width: number;
  height: number;
}

export interface CropRect {
  x: number;
  y: number;
  size: number; // square crop, in source pixels
}

export const MAX_INPUT_BYTES = 40 * 1024 * 1024;

export async function loadImage(file: File): Promise<LoadedImage> {
  if (!file.type.startsWith('image/') && !/\.(jpe?g|png|webp|heic|heif|gif)$/i.test(file.name)) {
    throw new Error('That file is not a photo. Please choose a JPEG, PNG or HEIC image.');
  }
  if (file.size > MAX_INPUT_BYTES) throw new Error('That photo is too large (over 40 MB).');
  const url = URL.createObjectURL(file);
  const el = new Image();
  el.decoding = 'async';
  el.src = url;
  try {
    await el.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new Error('This photo could not be opened on this device. Try another one, or a JPEG.');
  }
  // naturalWidth/Height already respect the photo's rotation in current browsers.
  return { el, width: el.naturalWidth, height: el.naturalHeight, url, release: () => URL.revokeObjectURL(url) };
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not process the photo.'))), type, quality),
  );
}

/** Keeps the whole photo, scaled so its longest side is at most `maxSide`. */
export async function downscale(img: LoadedImage, maxSide = 1600, quality = 0.85): Promise<EncodedImage> {
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const width = Math.round(img.width * scale);
  const height = Math.round(img.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not process the photo.');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img.el, 0, 0, width, height);
  return { blob: await canvasToBlob(canvas, 'image/jpeg', quality), width, height };
}

/** Cuts the square the user framed and scales it to `out` × `out` pixels. */
export async function cropSquare(img: LoadedImage, rect: CropRect, out = 1024, quality = 0.88): Promise<EncodedImage> {
  const size = Math.min(out, Math.round(rect.size));
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not process the photo.');
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#fffdf8';
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(img.el, rect.x, rect.y, rect.size, rect.size, 0, 0, size, size);
  return { blob: await canvasToBlob(canvas, 'image/jpeg', quality), width: size, height: size };
}

/** The square crop for a zoom level (1 = shortest side fills the frame) around a centre point in source pixels. */
export function cropAround(width: number, height: number, zoom: number, cx: number, cy: number): CropRect {
  const size = Math.min(width, height) / zoom;
  return {
    size,
    x: clamp(cx - size / 2, 0, width - size),
    y: clamp(cy - size / 2, 0, height - size),
  };
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
