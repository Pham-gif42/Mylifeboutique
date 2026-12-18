// Draws a social post onto a canvas at its exact export size.
// The preview and the exported image use this same code, so what you see is what you share.

import type { BoutiqueRoom, RoomLayout } from '../../domain/types';
import type { ObjectBox } from '../../domain/scenes';
import type { Drawable } from './images';
import { BODY_FONT, DISPLAY_FONT } from './images';

export type TemplateId = 'favorites' | 'boutique' | 'happy';
export type FormatId = 'story' | 'portrait' | 'square';
export type BackgroundId = 'ivory' | 'gingham' | 'sage' | 'butter';

export const FORMATS: Record<FormatId, { label: string; width: number; height: number }> = {
  story: { label: 'Story 9:16', width: 1080, height: 1920 },
  portrait: { label: 'Post 4:5', width: 1080, height: 1350 },
  square: { label: 'Square', width: 1080, height: 1080 },
};

export const TEMPLATES: Record<TemplateId, { label: string; maxItems: number }> = {
  favorites: { label: 'Monthly favorites', maxItems: 6 },
  boutique: { label: 'My wardrobe', maxItems: 0 },
  happy: { label: 'Little things', maxItems: 9 },
};

export const BACKGROUNDS: Record<BackgroundId, { label: string; base: string; swatch: string }> = {
  ivory: { label: 'Ivory', base: '#FFF8EE', swatch: '#FFF8EE' },
  gingham: { label: 'Pink gingham', base: '#FBEEEE', swatch: '#E8B4BA' },
  sage: { label: 'Sage', base: '#EEF0E3', swatch: '#BBC6A8' },
  butter: { label: 'Butter', base: '#FBF1D6', swatch: '#F7E5AC' },
};

const COCOA = '#5B4038';
const COCOA_SOFT = '#6A5047';
const ROSE_TEXT = '#8F4357';

export interface StudioItem {
  id: string;
  name: string;
  image: Drawable | null;
  isPhoto: boolean;
}

export interface Composition {
  template: TemplateId;
  format: FormatId;
  title: string;
  subtitle: string;
  background: BackgroundId;
  showNames: boolean;
  signature: boolean;
}

/** A realistic room (e.g. the wardrobe): artwork layers plus each object's laid-out box. */
export interface RealisticScene {
  back: Drawable;
  front: Drawable;
  hanger: Drawable | null;
  aspect: number; // width / height of the room artwork
  objects: { item: StudioItem; box: ObjectBox }[];
}

export interface BoutiqueScene {
  back: Drawable;
  front: Drawable;
  room: BoutiqueRoom;
  layout: RoomLayout;
  items: Map<string, StudioItem>;
}

// ---------- helpers ----------

function background(ctx: CanvasRenderingContext2D, w: number, h: number, id: BackgroundId) {
  ctx.fillStyle = BACKGROUNDS[id].base;
  ctx.fillRect(0, 0, w, h);
  if (id === 'gingham') {
    const step = 60;
    ctx.fillStyle = 'rgba(232,180,186,0.28)';
    for (let x = 0; x < w; x += step * 2) ctx.fillRect(x, 0, step, h);
    for (let y = 0; y < h; y += step * 2) ctx.fillRect(0, y, w, step);
  } else {
    // soft light from the upper left
    const g = ctx.createRadialGradient(w * 0.25, h * 0.15, 0, w * 0.25, h * 0.15, Math.max(w, h));
    g.addColorStop(0, 'rgba(255,255,255,0.75)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Splits text into at most `maxLines` lines that fit `maxWidth`, shrinking the font if needed. */
function fitText(ctx: CanvasRenderingContext2D, text: string, font: (px: number) => string, start: number, min: number, maxWidth: number, maxLines: number) {
  for (let px = start; px >= min; px -= 4) {
    ctx.font = font(px);
    const words = text.split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width <= maxWidth || !line) line = test;
      else {
        lines.push(line);
        line = word;
      }
    }
    if (line) lines.push(line);
    const widest = Math.max(0, ...lines.map((l) => ctx.measureText(l).width));
    if (lines.length <= maxLines && widest <= maxWidth) return { px, lines };
  }
  ctx.font = font(min);
  return { px: min, lines: [text] };
}

function drawTitle(ctx: CanvasRenderingContext2D, c: Composition, w: number, top: number, align: CanvasTextAlign = 'center') {
  const x = align === 'center' ? w / 2 : 96;
  let y = top;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  if (c.subtitle) {
    ctx.font = `600 30px ${BODY_FONT}`;
    ctx.fillStyle = ROSE_TEXT;
    ctx.fillText(c.subtitle.toUpperCase().split('').join('\u200A'), x, y);
    y += 30;
  }
  const t = fitText(ctx, c.title || ' ', (px) => `500 ${px}px ${DISPLAY_FONT}`, 104, 56, w - 192, 2);
  ctx.fillStyle = COCOA;
  for (const line of t.lines) {
    y += t.px * 1.08;
    ctx.fillText(line, x, y);
  }
  return y;
}

/** Draws an item centred in a box: illustrations as they are, photos as a little framed print. */
function drawItem(ctx: CanvasRenderingContext2D, item: StudioItem, cx: number, cy: number, size: number, rotate = 0) {
  if (!item.image) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotate);
  if (item.isPhoto) {
    const s = size * 0.8;
    const border = Math.max(6, s * 0.045);
    ctx.shadowColor = 'rgba(91,64,56,0.22)';
    ctx.shadowBlur = s * 0.08;
    ctx.shadowOffsetY = s * 0.04;
    roundRect(ctx, -s / 2, -s / 2, s, s, s * 0.14);
    ctx.fillStyle = '#FFFDF8';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    roundRect(ctx, -s / 2 + border, -s / 2 + border, s - border * 2, s - border * 2, s * 0.11);
    ctx.save();
    ctx.clip();
    ctx.drawImage(item.image, -s / 2 + border, -s / 2 + border, s - border * 2, s - border * 2);
    ctx.restore();
  } else {
    ctx.drawImage(item.image, -size / 2, -size / 2, size, size);
  }
  ctx.restore();
}

function drawName(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, px = 30) {
  const t = fitText(ctx, text, (p) => `600 ${p}px ${BODY_FONT}`, px, 20, maxWidth, 2);
  ctx.fillStyle = COCOA;
  ctx.textAlign = 'center';
  t.lines.forEach((line, i) => ctx.fillText(line, x, y + i * t.px * 1.2));
}

function drawSignature(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.font = `600 26px ${BODY_FONT}`;
  ctx.fillStyle = COCOA_SOFT;
  ctx.textAlign = 'center';
  ctx.fillText('made with My Life Boutique', w / 2, h - 56);
}

// ---------- templates ----------

function favorites(ctx: CanvasRenderingContext2D, c: Composition, w: number, h: number, items: StudioItem[]) {
  const titleBottom = drawTitle(ctx, c, w, 150);
  const list = items.slice(0, 6);
  const cols = c.format === 'story' ? 2 : 3;
  const rows = Math.max(1, Math.ceil(list.length / cols));
  const top = titleBottom + 70;
  const bottom = h - (c.signature ? 130 : 80);
  const gap = 28;
  const cellW = (w - 96 * 2 - gap * (cols - 1)) / cols;
  const cellH = Math.min((bottom - top - gap * (rows - 1)) / rows, cellW * 1.3);
  const gridH = rows * cellH + (rows - 1) * gap;
  const y0 = top + (bottom - top - gridH) / 2;
  list.forEach((item, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const rowCount = Math.min(cols, list.length - row * cols);
    const rowOffset = ((cols - rowCount) * (cellW + gap)) / 2;
    const x = 96 + rowOffset + col * (cellW + gap);
    const y = y0 + row * (cellH + gap);
    ctx.save();
    ctx.shadowColor = 'rgba(91,64,56,0.10)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 10;
    roundRect(ctx, x, y, cellW, cellH, 36);
    ctx.fillStyle = '#FFFDF8';
    ctx.fill();
    ctx.restore();
    const nameSpace = c.showNames ? 90 : 0;
    const art = Math.min(cellW * 0.82, cellH - nameSpace - 30);
    drawItem(ctx, item, x + cellW / 2, y + 20 + (cellH - nameSpace - 20) / 2, art);
    if (c.showNames) drawName(ctx, item.name, x + cellW / 2, y + cellH - nameSpace + 34, cellW - 40, cols === 3 ? 26 : 30);
  });
}

// Small fixed offsets and tilts so the grid feels hand-placed (same every time).
const JITTER = [
  [-0.06, 0.04, -0.07],
  [0.05, -0.05, 0.06],
  [-0.03, 0.06, 0.03],
  [0.06, 0.02, -0.05],
  [-0.05, -0.04, 0.08],
  [0.03, 0.05, -0.03],
  [-0.04, 0.0, 0.05],
  [0.05, 0.06, -0.06],
  [0.0, -0.05, 0.04],
] as const;

function happy(ctx: CanvasRenderingContext2D, c: Composition, w: number, h: number, items: StudioItem[]) {
  const titleBottom = drawTitle(ctx, c, w, 150, 'left');
  const list = items.slice(0, 9);
  const n = Math.max(1, list.length);
  const cols = n <= 2 ? n : n <= 4 ? 2 : 3;
  const rows = Math.ceil(n / cols);
  const left = 70;
  const top = titleBottom + 50;
  const bottom = h - (c.signature ? 120 : 60);
  const cellW = (w - left * 2) / cols;
  const cellH = (bottom - top) / rows;
  const labelSpace = c.showNames ? 56 : 0;
  list.forEach((item, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const inRow = Math.min(cols, n - row * cols);
    const offset = ((cols - inRow) * cellW) / 2;
    const [jx, jy, rot] = JITTER[i];
    const size = Math.min(cellW, cellH - labelSpace) * 0.78;
    const cx = left + offset + (col + 0.5) * cellW + jx * cellW;
    const cy = top + (row + 0.5) * cellH - labelSpace / 2 + jy * (cellH - labelSpace) * 0.5;
    drawItem(ctx, item, cx, cy, size, rot);
    if (c.showNames) {
      ctx.save();
      const t = fitText(ctx, item.name, (p) => `italic 500 ${p}px ${DISPLAY_FONT}`, 32, 22, cellW - 24, 1);
      ctx.fillStyle = COCOA_SOFT;
      ctx.textAlign = 'center';
      let label = t.lines[0];
      while (ctx.measureText(label).width > cellW - 24 && label.length > 4) label = `${label.slice(0, -2)}…`;
      ctx.fillText(label, cx, cy + size / 2 + 42);
      ctx.restore();
    }
  });
}

function boutique(ctx: CanvasRenderingContext2D, c: Composition, w: number, h: number, scene: BoutiqueScene) {
  const titleBottom = drawTitle(ctx, c, w, c.format === 'square' ? 110 : 150);
  const top = titleBottom + 40;
  const bottom = h - (c.signature ? 110 : 50);
  const sh = Math.min(bottom - top, (w - 80) * 1.25);
  const sw = sh * 0.8;
  const sx = (w - sw) / 2;
  const sy = top + (bottom - top - sh) / 2;
  ctx.drawImage(scene.back, sx, sy, sw, sh);
  const placed = scene.room.placements
    .map((p) => ({ p, slot: scene.layout.slots.find((s) => s.id === p.slotId) }))
    .filter((x) => x.slot)
    .sort((a, b) => (a.slot?.z ?? 0) - (b.slot?.z ?? 0));
  for (const { p, slot } of placed) {
    const item = scene.items.get(p.collectibleId);
    if (!item || !slot) continue;
    const size = (slot.size / 100) * sw;
    const cx = sx + (slot.x / 100) * sw;
    const cy = sy + (slot.y / 100) * sh - size / 2 + size * 0.07;
    drawItem(ctx, item, cx, cy, size);
  }
  ctx.drawImage(scene.front, sx, sy, sw, sh);
}

function realistic(ctx: CanvasRenderingContext2D, c: Composition, w: number, h: number, scene: RealisticScene) {
  const titleBottom = drawTitle(ctx, c, w, c.format === 'square' ? 110 : 150);
  const top = titleBottom + 40;
  const bottom = h - (c.signature ? 110 : 50);
  const sh = Math.min(bottom - top, (w - 80) / scene.aspect);
  const sw = sh * scene.aspect;
  const sx = (w - sw) / 2;
  const sy = top + (bottom - top - sh) / 2;
  ctx.save();
  roundRect(ctx, sx, sy, sw, sh, 28);
  ctx.clip();
  ctx.drawImage(scene.back, sx, sy, sw, sh);
  const X = (p: number) => sx + (p / 100) * sw;
  const Y = (p: number) => sy + (p / 100) * sh;
  for (const { item, box } of scene.objects) {
    if (!item.image) continue;
    const hanging = Boolean(box.hanger);
    ctx.save();
    ctx.filter = `brightness(${box.shade})`;
    // cast shadow on the back panel, light from the upper left (same as the app)
    ctx.shadowColor = hanging ? 'rgba(50,32,20,0.34)' : 'rgba(50,32,20,0.3)';
    ctx.shadowBlur = hanging ? sw * 0.012 : sw * 0.006;
    ctx.shadowOffsetX = hanging ? sw * 0.012 : sw * 0.005;
    ctx.shadowOffsetY = hanging ? sw * 0.016 : sw * 0.004;
    ctx.drawImage(item.image, X(box.left), Y(box.top), (box.width / 100) * sw, (box.height / 100) * sh);
    if (box.hanger && scene.hanger) {
      ctx.shadowBlur = sw * 0.005;
      ctx.drawImage(scene.hanger, X(box.hanger.left), Y(box.hanger.top), (box.hanger.width / 100) * sw, (box.hanger.height / 100) * sh);
    }
    ctx.restore();
  }
  ctx.drawImage(scene.front, sx, sy, sw, sh);
  ctx.restore();
}

export function renderComposition(
  canvas: HTMLCanvasElement,
  c: Composition,
  items: StudioItem[],
  scene: BoutiqueScene | null,
  realisticScene: RealisticScene | null = null,
) {
  const { width: w, height: h } = FORMATS[c.format];
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, w, h);
  background(ctx, w, h, c.background);
  if (c.template === 'favorites') favorites(ctx, c, w, h, items);
  else if (c.template === 'happy') happy(ctx, c, w, h, items);
  else if (realisticScene) realistic(ctx, c, w, h, realisticScene);
  else if (scene) boutique(ctx, c, w, h, scene);
  if (c.signature) drawSignature(ctx, w, h);
}

/** A one-image summary of a month, for sharing from My Life Wrapped (Story size). */
export function renderWrappedCard(
  canvas: HTMLCanvasElement,
  card: { eyebrow: string; title: string; stats: string; items: StudioItem[]; signature: boolean },
) {
  const w = 1080;
  const h = 1920;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  background(ctx, w, h, 'gingham');
  const c: Composition = {
    template: 'favorites',
    format: 'story',
    title: card.title,
    subtitle: card.eyebrow,
    background: 'gingham',
    showNames: false,
    signature: card.signature,
  };
  let y = drawTitle(ctx, c, w, 170);
  ctx.font = `600 34px ${BODY_FONT}`;
  ctx.fillStyle = COCOA;
  ctx.textAlign = 'center';
  y += 76;
  ctx.fillText(card.stats, w / 2, y);

  const list = card.items.slice(0, 9);
  const cols = list.length <= 4 ? 2 : 3;
  const rows = Math.max(1, Math.ceil(list.length / cols));
  const top = y + 70;
  const bottom = h - (card.signature ? 140 : 90);
  const gap = 26;
  const cell = Math.min((w - 120 - gap * (cols - 1)) / cols, (bottom - top - gap * (rows - 1)) / rows);
  const gridW = cols * cell + (cols - 1) * gap;
  const gridH = rows * cell + (rows - 1) * gap;
  const y0 = top + (bottom - top - gridH) / 2;
  list.forEach((item, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const inRow = Math.min(cols, list.length - row * cols);
    const x = (w - gridW) / 2 + ((cols - inRow) * (cell + gap)) / 2 + col * (cell + gap);
    const yy = y0 + row * (cell + gap);
    ctx.save();
    ctx.shadowColor = 'rgba(91,64,56,0.10)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 10;
    roundRect(ctx, x, yy, cell, cell, 40);
    ctx.fillStyle = '#FFFDF8';
    ctx.fill();
    ctx.restore();
    drawItem(ctx, item, x + cell / 2, yy + cell / 2, cell * 0.8);
  });
  if (card.signature) drawSignature(ctx, w, h);
}
