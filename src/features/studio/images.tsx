// Turns collectibles and the boutique into images a canvas can draw.
// Illustrations are React SVG components, rendered to markup and loaded as images.

import { renderToStaticMarkup } from 'react-dom/server';
import type { BoutiqueRoom, Collectible } from '../../domain/types';
import { SampleArtStandalone, ArtGradients } from '../../assets/sampleArt';
import { Architecture, Foreground } from '../boutique/BoutiqueStage';
import { localRepository } from '../../data/repositories';

export type Drawable = HTMLImageElement;

export const DISPLAY_FONT = "'Iowan Old Style', 'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif";
export const BODY_FONT = "ui-rounded, 'SF Pro Rounded', 'Nunito', system-ui, -apple-system, 'Segoe UI', sans-serif";

function loadFromUrl(url: string, revoke = false): Promise<Drawable> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (revoke) URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      if (revoke) URL.revokeObjectURL(url);
      reject(new Error('An image could not be prepared for export.'));
    };
    img.src = url;
  });
}

export const loadDrawable = (url: string) => loadFromUrl(url);

export function svgToImage(markup: string): Promise<Drawable> {
  return loadFromUrl(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`);
}

const cache = new Map<string, Promise<Drawable | null>>();

/** The picture of a collectible: its illustration, or its framed photo. Null if it has none. */
export function collectibleImage(item: Collectible): Promise<Drawable | null> {
  const ref = item.generatedImage ?? item.originalImage;
  const key = ref
    ? ref.kind === 'builtin'
      ? `art:${ref.assetId}`
      : ref.kind === 'asset'
        ? `asset:${ref.src}`
        : `blob:${ref.blobId}`
    : `none:${item.id}`;
  const hit = cache.get(key);
  if (hit) return hit;
  let job: Promise<Drawable | null>;
  if (!ref) job = Promise.resolve(null);
  else if (ref.kind === 'builtin') job = svgToImage(renderToStaticMarkup(<SampleArtStandalone assetId={ref.assetId} />));
  else if (ref.kind === 'asset') job = loadFromUrl(ref.src);
  else
    job = localRepository.getBlob(ref.blobId).then((stored) =>
      stored ? loadFromUrl(URL.createObjectURL(stored.blob), true) : null,
    );
  job = job.catch(() => null);
  cache.set(key, job);
  return job;
}

/** The empty shop (walls, awning, sign, shelves) and its foreground decor, as two images. */
export async function boutiqueImages(room: BoutiqueRoom, name: string): Promise<{ back: Drawable; front: Drawable }> {
  const wrap = (inner: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="1200" height="1500">${renderToStaticMarkup(<ArtGradients />)}${inner}</svg>`;
  const [back, front] = await Promise.all([
    svgToImage(wrap(renderToStaticMarkup(<Architecture room={room} name={name} fontFamily={DISPLAY_FONT} />))),
    svgToImage(wrap(renderToStaticMarkup(<Foreground />))),
  ]);
  return { back, front };
}
