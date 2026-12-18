// Realistic miniature scenes: room artwork in layers, typed anchors, 1:12 scale.
// Pure data and maths only, so it can be tested without a browser.

import type { ObjectKind, Placement, RealSize } from './types';

export type AnchorKind = 'rail' | 'shelf' | 'floor' | 'hook' | 'table';

export interface SceneAnchor {
  id: string;
  label: string;
  kind: AnchorKind;
  /** Horizontal span in stage percent; a rail or shelf holds several items along it. */
  x0: number;
  x1: number;
  /** Rails: where hanger hooks sit. Shelves: the surface objects stand on. Stage percent. */
  y: number;
  /** 0 = front of the furniture, 1 = back. Further back is drawn smaller and darker. */
  depth: number;
  accepts: ObjectKind[];
  /** Tallest real object (cm) that fits, so nothing pokes through a shelf. */
  maxHeightCm?: number;
  /** How many pieces fit along it before it counts as full (default: rails 8, others 5). */
  capacity?: number;
}

export interface SceneTemplate {
  id: string;
  name: string;
  /** For sentences: "placed in your beauty room". */
  noun: string;
  /** Shown under the scene. */
  hint: string;
  empty: { title: string; text: string };
  /** Design size of the artwork in pixels (the stage keeps this aspect ratio). */
  width: number;
  height: number;
  /** What the stage shows in real-world centimetres (for 1:12 sizing). */
  realWidthCm: number;
  realHeightCm: number;
  back: string;
  front: string;
  anchors: SceneAnchor[];
  hanger?: { src: string; widthCm: number; aspect: number; hookY: number; shoulderY: number };
}

export const GARMENTS: ObjectKind[] = ['dress', 'top', 'outerwear', 'bottoms'];

export const DEFAULT_SIZES: Record<ObjectKind, { heightCm: number; widthCm: number }> = {
  dress: { heightCm: 105, widthCm: 45 },
  top: { heightCm: 65, widthCm: 50 },
  outerwear: { heightCm: 95, widthCm: 50 },
  bottoms: { heightCm: 95, widthCm: 38 },
  bag: { heightCm: 26, widthCm: 30 },
  shoes: { heightCm: 11, widthCm: 30 },
  bottle: { heightCm: 11, widthCm: 6 },
  cosmetic: { heightCm: 9, widthCm: 3 },
  book: { heightCm: 23, widthCm: 16 },
  drink: { heightCm: 14, widthCm: 9 },
  food: { heightCm: 8, widthCm: 14 },
  flowers: { heightCm: 45, widthCm: 30 },
  souvenir: { heightCm: 15, widthCm: 12 },
};

export const KIND_LABELS: Record<ObjectKind, string> = {
  dress: 'Dress',
  top: 'Top or shirt',
  outerwear: 'Coat or jacket',
  bottoms: 'Trousers or skirt',
  bag: 'Handbag',
  shoes: 'Shoes',
  bottle: 'Perfume or bottle',
  cosmetic: 'Make-up',
  book: 'Book',
  drink: 'Drink',
  food: 'Food',
  flowers: 'Flowers',
  souvenir: 'Souvenir',
};

export const defaultSize = (kind: ObjectKind): RealSize => ({ ...DEFAULT_SIZES[kind], source: 'default' });

const px = (v: number, of: number) => (v / of) * 100;

/** A realistic oak wardrobe: bag shelf, brass rail, shoe shelf, wardrobe floor. Artwork 1200 × 1500. */
export const WARDROBE: SceneTemplate = {
  id: 'wardrobe',
  name: 'Wardrobe',
  noun: 'wardrobe',
  hint: 'Tap a piece to open it. Drag to move it along the rail or between shelves.',
  empty: { title: 'Your wardrobe is waiting', text: 'Photograph a dress, a bag or your favourite shoes to begin.' },
  width: 1200,
  height: 1500,
  realWidthCm: 200,
  realHeightCm: 250,
  back: './scenes/wardrobe-back.webp',
  front: './scenes/wardrobe-front.webp',
  hanger: { src: './miniatures/hanger-wood.webp', widthCm: 42, aspect: 735 / 215, hookY: 0.22, shoulderY: 0.6 },
  anchors: [
    { id: 'bag-shelf', label: 'bag shelf', kind: 'shelf', x0: px(210, 1200), x1: px(990, 1200), y: px(398, 1500), depth: 0.7, accepts: ['bag'], maxHeightCm: 38 },
    { id: 'rail', label: 'rail', kind: 'rail', x0: px(230, 1200), x1: px(970, 1200), y: px(460, 1500), depth: 0.55, accepts: GARMENTS, maxHeightCm: 125 },
    { id: 'shoe-shelf', label: 'shoe shelf', kind: 'shelf', x0: px(220, 1200), x1: px(980, 1200), y: px(1206, 1500), depth: 0.35, accepts: ['shoes'], maxHeightCm: 18 },
    { id: 'wardrobe-floor', label: 'wardrobe floor', kind: 'floor', x0: px(220, 1200), x1: px(980, 1200), y: px(1326, 1500), depth: 0.2, accepts: ['shoes', 'bag'], maxHeightCm: 18 },
  ],
};

/**
 * A vanity corner seen close up (80 × 100 cm): arched mirror, four small glass shelves, marble-topped vanity.
 * The camera is closer than in the wardrobe, so small things read well; the scale inside the room is still 1:12.
 */
export const BEAUTY: SceneTemplate = {
  id: 'beauty',
  name: 'Beauty room',
  noun: 'beauty room',
  hint: 'Tap a piece to open it. Drag to move it along the vanity or onto a glass shelf.',
  empty: { title: 'Your beauty room is waiting', text: 'Photograph a perfume, a lipstick or a favourite cream to begin.' },
  width: 1200,
  height: 1500,
  realWidthCm: 80,
  realHeightCm: 100,
  back: './scenes/beauty-back.webp',
  front: './scenes/beauty-front.webp',
  anchors: [
    { id: 'vanity', label: 'vanity', kind: 'table', x0: px(120, 1200), x1: px(1080, 1200), y: px(1172, 1500), depth: 0.3, accepts: ['bottle', 'cosmetic', 'flowers'], maxHeightCm: 60, capacity: 8 },
    { id: 'shelf-left-top', label: 'top left shelf', kind: 'shelf', x0: px(118, 1200), x1: px(320, 1200), y: px(556, 1500), depth: 0.6, accepts: ['bottle', 'cosmetic'], maxHeightCm: 18, capacity: 3 },
    { id: 'shelf-right-top', label: 'top right shelf', kind: 'shelf', x0: px(880, 1200), x1: px(1082, 1200), y: px(556, 1500), depth: 0.6, accepts: ['bottle', 'cosmetic'], maxHeightCm: 18, capacity: 3 },
    { id: 'shelf-left-low', label: 'lower left shelf', kind: 'shelf', x0: px(118, 1200), x1: px(320, 1200), y: px(856, 1500), depth: 0.6, accepts: ['bottle', 'cosmetic'], maxHeightCm: 18, capacity: 3 },
    { id: 'shelf-right-low', label: 'lower right shelf', kind: 'shelf', x0: px(880, 1200), x1: px(1082, 1200), y: px(856, 1500), depth: 0.6, accepts: ['bottle', 'cosmetic'], maxHeightCm: 18, capacity: 3 },
  ],
};

/** Rooms in the order they are offered. */
export const SCENE_LIST: SceneTemplate[] = [WARDROBE, BEAUTY];

export const SCENES: Record<string, SceneTemplate> = Object.fromEntries(SCENE_LIST.map((s) => [s.id, s]));

/** The room a kind of object belongs in, if any room takes it yet. */
export const sceneForKind = (kind: ObjectKind | undefined): SceneTemplate | null =>
  (kind && SCENE_LIST.find((s) => s.anchors.some((a) => a.accepts.includes(kind)))) || null;

export const sceneById = (id: string | undefined): SceneTemplate | null => (id ? SCENES[id] ?? null : null);

export const depthScale = (depth: number) => 1 - 0.08 * depth;

export interface ObjectBox {
  left: number; // stage percent
  top: number;
  width: number;
  height: number;
  z: number;
  /** Brightness multiplier for depth (1 = front). */
  shade: number;
  hanger?: { left: number; top: number; width: number; height: number };
}

/**
 * Where an object goes on the stage, in stage percent.
 * Size = real size ÷ scene real size × stage, × depth factor. Width follows the image's own aspect ratio.
 */
export function layoutObject(
  scene: SceneTemplate,
  anchor: SceneAnchor,
  realSize: RealSize,
  imageAspect: number, // width / height of the visible image
  offset: number,
): ObjectBox {
  const ds = depthScale(anchor.depth);
  const cap = anchor.maxHeightCm ? Math.min(realSize.heightCm, anchor.maxHeightCm) : realSize.heightCm;
  const height = (cap / scene.realHeightCm) * 100 * ds;
  const width = height * imageAspect * (scene.height / scene.width);
  const cx = anchor.x0 + Math.max(0, Math.min(1, offset)) * (anchor.x1 - anchor.x0);
  const shade = 1 - 0.06 * anchor.depth;
  const baseZ = Math.round((1 - anchor.depth) * 100);
  if (anchor.kind === 'rail' && scene.hanger) {
    const hw = (scene.hanger.widthCm / scene.realWidthCm) * 100 * ds;
    const hh = hw / scene.hanger.aspect * (scene.width / scene.height);
    const htop = anchor.y - scene.hanger.hookY * hh;
    const top = htop + scene.hanger.shoulderY * hh;
    return {
      left: cx - width / 2,
      top,
      width,
      height,
      z: baseZ + Math.round(offset * 40),
      shade,
      hanger: { left: cx - hw / 2, top: htop, width: hw, height: hh },
    };
  }
  return { left: cx - width / 2, top: anchor.y - height + 0.15, width, height, z: baseZ + Math.round(offset * 40), shade };
}

/** The anchor area a pointer at (x, y) stage percent is over, if any. */
export function anchorAt(scene: SceneTemplate, x: number, y: number): SceneAnchor | null {
  let best: SceneAnchor | null = null;
  let bestDist = Infinity;
  for (const a of scene.anchors) {
    if (x < a.x0 - 6 || x > a.x1 + 6) continue;
    // Rails catch the whole hanging zone below them; shelves catch the space just above.
    const top = a.kind === 'rail' ? a.y - 6 : a.y - 14;
    const bottom = a.kind === 'rail' ? a.y + 40 : a.y + 3;
    if (y < top || y > bottom) continue;
    const dist = Math.abs(y - (a.kind === 'rail' ? a.y + 15 : a.y - 5));
    if (dist < bestDist) {
      best = a;
      bestDist = dist;
    }
  }
  return best;
}

export const offsetAt = (a: SceneAnchor, x: number) => Math.max(0, Math.min(1, (x - a.x0) / (a.x1 - a.x0)));

/** The first anchor that accepts this kind, and the emptiest spot along it. */
export function autoPlace(scene: SceneTemplate, kind: ObjectKind, placements: Placement[]): { anchorId: string; offset: number } | null {
  for (const a of scene.anchors) {
    if (!a.accepts.includes(kind)) continue;
    const taken = placements.filter((p) => p.slotId === a.id).map((p) => p.offset ?? 0.5).sort((x, y) => x - y);
    if (taken.length >= (a.capacity ?? (a.kind === 'rail' ? 8 : 5))) continue;
    // biggest gap between neighbours (including the ends)
    const points = [0, ...taken, 1];
    let bestGap = -1;
    let at = 0.5;
    for (let i = 0; i < points.length - 1; i++) {
      const gap = points[i + 1] - points[i];
      if (gap > bestGap) {
        bestGap = gap;
        at = taken.length === 0 ? 0.5 : i === 0 ? points[1] / 2 : i === points.length - 2 ? (points[i] + 1) / 2 : (points[i] + points[i + 1]) / 2;
      }
    }
    return { anchorId: a.id, offset: Math.max(0.05, Math.min(0.95, at)) };
  }
  return null;
}
