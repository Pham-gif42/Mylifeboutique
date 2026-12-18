// Renders a realistic miniature room as independent layers and lets people move objects.
// Layers, back to front: room artwork → cast shadows → objects (by depth) → front occluders → light.
// Every object is its own transparent image, so adding or moving one never redraws the room.

import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import type { BoutiqueRoom, Collectible, ImageRef } from '../../domain/types';
import { KIND_LABELS, anchorAt, defaultSize, layoutObject, offsetAt } from '../../domain/scenes';
import type { SceneTemplate } from '../../domain/scenes';
import { useImageUrl } from '../../ui/components/MiniatureImage';

const DRAG_START = 6;

function aspectOf(ref: ImageRef | undefined): number {
  if (!ref) return 1;
  if (ref.kind === 'asset' || ref.kind === 'blob') return ref.width / Math.max(1, ref.height);
  return 1;
}

// Low-resolution alpha masks of each object image, for pixel-accurate tapping on overlapping pieces.
const alphaMasks = new Map<string, { w: number; h: number; a: Uint8ClampedArray }>();

function rememberAlpha(img: HTMLImageElement) {
  const src = img.currentSrc || img.src;
  if (!src || alphaMasks.has(src) || !img.naturalWidth) return;
  const h = 96;
  const w = Math.max(1, Math.round((img.naturalWidth / img.naturalHeight) * h));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  ctx.drawImage(img, 0, 0, w, h);
  try {
    const d = ctx.getImageData(0, 0, w, h).data;
    const a = new Uint8ClampedArray(w * h);
    for (let i = 0; i < w * h; i++) a[i] = d[i * 4 + 3];
    alphaMasks.set(src, { w, h, a });
  } catch {
    /* cross-origin images can't be read; they fall back to their box */
  }
}

function opaqueAt(src: string | null, u: number, v: number): boolean {
  if (u < 0 || v < 0 || u > 1 || v > 1) return false;
  const m = src ? alphaMasks.get(src) : undefined;
  if (!m) return true; // not measured yet: the whole box counts
  const x = Math.min(m.w - 1, Math.floor(u * m.w));
  const y = Math.min(m.h - 1, Math.floor(v * m.h));
  return m.a[y * m.w + x] > 40;
}

function useObjectSrc(item: Collectible): string | null {
  const ref = item.generatedImage;
  const url = useImageUrl(ref?.kind === 'blob' ? ref : undefined);
  return ref?.kind === 'asset' ? ref.src : url;
}

function ObjectImage({ item, onSrc }: { item: Collectible; onSrc: (id: string, src: string) => void }) {
  const src = useObjectSrc(item);
  return src ? (
    <img
      src={src}
      alt=""
      draggable={false}
      onLoad={(e) => {
        rememberAlpha(e.currentTarget);
        onSrc(item.id, e.currentTarget.currentSrc || e.currentTarget.src);
      }}
    />
  ) : null;
}

interface Drag {
  id: string;
  pointerId: number;
  startX: number;
  startY: number;
  dx: number;
  dy: number;
  active: boolean;
}

export function MiniatureScene(props: {
  scene: SceneTemplate;
  room: BoutiqueRoom;
  collectibles: Collectible[];
  onSelect: (id: string) => void;
  onMove: (id: string, anchorId: string, offset: number) => void;
  onReject: (message: string) => void;
  selectedId?: string | null;
}) {
  const { scene, room, collectibles, onSelect, onMove, onReject } = props;
  const stage = useRef<HTMLDivElement | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const srcs = useRef(new Map<string, string>());
  const byId = new Map(collectibles.map((c) => [c.id, c]));

  const toStage = (clientX: number, clientY: number) => {
    const r = stage.current?.getBoundingClientRect();
    if (!r) return { x: -1, y: -1 };
    return { x: ((clientX - r.left) / r.width) * 100, y: ((clientY - r.top) / r.height) * 100 };
  };

  const placed = room.placements
    .map((p) => {
      const item = byId.get(p.collectibleId);
      const anchor = scene.anchors.find((a) => a.id === p.slotId);
      if (!item || !anchor || !item.generatedImage) return null;
      const size = item.realSize ?? defaultSize(item.objectKind ?? 'souvenir');
      const box = layoutObject(scene, anchor, size, aspectOf(item.generatedImage), p.offset ?? 0.5);
      return { item, anchor, box, offset: p.offset ?? 0.5 };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .sort((a, b) => a.box.z - b.box.z);

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d || e.pointerId !== d.pointerId) return;
      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;
      if (!d.active && Math.hypot(dx, dy) < DRAG_START) return;
      d.active = true;
      d.dx = dx;
      d.dy = dy;
      e.preventDefault();
      setDrag({ ...d });
      const p = toStage(e.clientX, e.clientY);
      setTarget(anchorAt(scene, p.x, p.y)?.id ?? null);
    };
    const end = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d || e.pointerId !== d.pointerId) return;
      dragRef.current = null;
      setDrag(null);
      setTarget(null);
      if (!d.active) return;
      suppressClick.current = true;
      setTimeout(() => (suppressClick.current = false), 0);
      if (e.type !== 'pointerup') return;
      const item = byId.get(d.id);
      const p = toStage(e.clientX, e.clientY);
      const anchor = anchorAt(scene, p.x, p.y);
      if (!item || !anchor) return;
      if (!item.objectKind || !anchor.accepts.includes(item.objectKind)) {
        const kind = item.objectKind ? KIND_LABELS[item.objectKind].toLowerCase() : 'this';
        onReject(`A ${kind} doesn’t go on the ${anchor.label}.`);
        return;
      }
      onMove(d.id, anchor.id, offsetAt(anchor, p.x));
    };
    const up = (e: PointerEvent) => {
      const d = dragRef.current;
      if (d && e.pointerId === d.pointerId && !d.active && e.type === 'pointerup') {
        dragRef.current = null;
        onSelect(d.id);
        return;
      }
      end(e);
    };
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', end);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', end);
    };
  });

  // On touch screens, a finger on a piece holds the page still so the piece can be dragged;
  // a finger on empty wardrobe still scrolls the page.
  const pieceAtRef = useRef<(x: number, y: number) => string | null>(() => null);
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t || e.touches.length > 1) return;
      const p = toStage(t.clientX, t.clientY);
      if (pieceAtRef.current(p.x, p.y)) e.preventDefault();
    };
    el.addEventListener('touchstart', onTouchStart, { passive: false });
    return () => el.removeEventListener('touchstart', onTouchStart);
    // toStage reads the ref only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** The front-most piece whose visible pixels (or hanger) are under the point. */
  const pieceAt = (x: number, y: number): string | null => {
    for (let i = placed.length - 1; i >= 0; i--) {
      const { item, box } = placed[i];
      const u = (x - box.left) / box.width;
      const v = (y - box.top) / box.height;
      if (opaqueAt(srcs.current.get(item.id) ?? null, u, v)) return item.id;
      const hg = box.hanger;
      if (hg && x >= hg.left && x <= hg.left + hg.width && y >= hg.top && y <= box.top) return item.id;
    }
    // Tiny pieces (true 1:12 shoes are ~20 px on a phone) get a 44 px tap zone around them.
    const r = stage.current?.getBoundingClientRect();
    if (r) {
      const minW = (44 / r.width) * 100;
      const minH = (44 / r.height) * 100;
      for (let i = placed.length - 1; i >= 0; i--) {
        const { item, box } = placed[i];
        if (box.hanger || (box.width >= minW && box.height >= minH)) continue;
        const cx = box.left + box.width / 2;
        const cy = box.top + box.height / 2;
        if (Math.abs(x - cx) <= Math.max(box.width, minW) / 2 && Math.abs(y - cy) <= Math.max(box.height, minH) / 2) return item.id;
      }
    }
    return null;
  };
  pieceAtRef.current = pieceAt;

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !e.isPrimary) return;
    const p = toStage(e.clientX, e.clientY);
    const id = pieceAt(p.x, p.y);
    if (!id) return;
    dragRef.current = { id, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, dx: 0, dy: 0, active: false };
  };

  // Keyboard: arrows slide an item along its rail or shelf.
  const onKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>, id: string, anchorId: string, offset: number) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const next = Math.max(0, Math.min(1, offset + (e.key === 'ArrowLeft' ? -0.05 : 0.05)));
    onMove(id, anchorId, next);
  };

  const pct = (v: number) => `${v}%`;

  return (
    <div
      ref={stage}
      onPointerDown={onPointerDown}
      className="scene"
      style={{ aspectRatio: `${scene.width} / ${scene.height}` }}
      role="group"
      aria-label={`${scene.name}. Tap a piece to open it, drag it to move it.`}
    >
      <img className="scene-layer" src={scene.back} alt="" draggable={false} />

      {target && (
        <div className="scene-targets" aria-hidden="true">
          {scene.anchors
            .filter((a) => a.id === target)
            .map((a) => (
              <span
                key={a.id}
                className="scene-target"
                style={{ left: pct(a.x0), width: pct(a.x1 - a.x0), top: pct(a.kind === 'rail' ? a.y - 1.2 : a.y - 1.4) }}
              />
            ))}
        </div>
      )}

      {placed.map(({ item, anchor, box, offset }) => {
        const dragging = drag?.active && drag.id === item.id;
        const hanging = Boolean(box.hanger);
        return (
          <button
            key={item.id}
            type="button"
            className={`scene-object${hanging ? ' is-hanging' : ' is-standing'}${dragging ? ' is-dragging' : ''}${props.selectedId === item.id ? ' is-selected' : ''}`}
            style={{
              left: pct(Math.min(box.left, box.hanger?.left ?? box.left)),
              top: pct(box.hanger ? box.hanger.top : box.top),
              width: pct(Math.max(box.width, box.hanger?.width ?? 0)),
              height: pct(box.hanger ? box.top + box.height - box.hanger.top : box.height),
              zIndex: dragging ? 500 : box.z,
              transform: dragging ? `translate(${drag?.dx}px, ${drag?.dy}px)` : undefined,
              filter: `brightness(${box.shade})`,
            }}
            onClick={() => {
              // Pointer taps are handled by pixel-accurate hit testing on the stage; this is for keyboards.
              if (suppressClick.current) return;
              onSelect(item.id);
            }}
            onKeyDown={(e) => onKeyDown(e, item.id, anchor.id, offset)}
            aria-label={`${item.name}${item.artSource === 'sample' ? ' (sample)' : ''}, on the ${anchor.label}`}
          >
            {box.hanger && scene.hanger && (
              <img
                className="scene-hanger"
                src={scene.hanger.src}
                alt=""
                draggable={false}
                style={{
                  left: pct(((box.hanger.left - Math.min(box.left, box.hanger.left)) / Math.max(box.width, box.hanger.width)) * 100),
                  width: pct((box.hanger.width / Math.max(box.width, box.hanger.width)) * 100),
                  top: 0,
                }}
              />
            )}
            <span
              className="scene-art"
              style={{
                left: pct(((box.left - Math.min(box.left, box.hanger?.left ?? box.left)) / Math.max(box.width, box.hanger?.width ?? 0)) * 100),
                width: pct((box.width / Math.max(box.width, box.hanger?.width ?? 0)) * 100),
                top: pct(box.hanger ? ((box.top - box.hanger.top) / (box.top + box.height - box.hanger.top)) * 100 : 0),
                bottom: 0,
              }}
            >
              {!hanging && <span className="contact-shadow" aria-hidden="true" />}
              <ObjectImage item={item} onSrc={(id, src) => srcs.current.set(id, src)} />
            </span>
          </button>
        );
      })}

      <img className="scene-layer scene-front" src={scene.front} alt="" draggable={false} />
      <div className="scene-light" aria-hidden="true" />
    </div>
  );
}
