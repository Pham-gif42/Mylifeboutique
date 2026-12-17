// A square frame over the photo: drag to move, pinch or use the slider to zoom.

import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { LoadedImage, CropRect } from '../../data/imageProcessing';
import { clamp, cropAround } from '../../data/imageProcessing';

export const MAX_ZOOM = 4;

export function CropFrame(props: { image: LoadedImage; onChange: (rect: CropRect) => void }) {
  const { image, onChange } = props;
  const frame = useRef<HTMLDivElement | null>(null);
  const [frameSize, setFrameSize] = useState(300);
  const [zoom, setZoom] = useState(1);
  const [center, setCenter] = useState({ x: image.width / 2, y: image.height / 2 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinchStart = useRef<{ dist: number; zoom: number } | null>(null);

  const rect = cropAround(image.width, image.height, zoom, center.x, center.y);
  const scale = frameSize / rect.size; // screen px per source px

  useEffect(() => {
    onChange(rect);
    // rect is derived from these values
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom, center.x, center.y, image]);

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const measure = () => setFrameSize(el.clientWidth || 300);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Keep the centre inside the area a crop of this size can reach.
  const settle = (cx: number, cy: number, z: number) => {
    const size = Math.min(image.width, image.height) / z;
    return {
      x: clamp(cx, size / 2, image.width - size / 2),
      y: clamp(cy, size / 2, image.height - size / 2),
    };
  };

  const setZoomKeepingCentre = (z: number) => {
    const next = clamp(z, 1, MAX_ZOOM);
    setZoom(next);
    setCenter((c) => settle(c.x, c.y, next));
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    (e.currentTarget as HTMLDivElement).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinchStart.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom };
    }
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const now = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, now);
    if (pointers.current.size >= 2 && pinchStart.current) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      setZoomKeepingCentre(pinchStart.current.zoom * (dist / pinchStart.current.dist));
      return;
    }
    const dx = (now.x - prev.x) / scale;
    const dy = (now.y - prev.y) / scale;
    setCenter((c) => settle(c.x - dx, c.y - dy, zoom));
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinchStart.current = null;
  };

  return (
    <div className="crop">
      <div
        className="crop-frame"
        ref={frame}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        role="img"
        aria-label="Photo framing area. Drag to move the photo."
      >
        <img
          src={image.url}
          alt=""
          draggable={false}
          style={{
            width: image.width * scale,
            height: image.height * scale,
            transform: `translate(${-rect.x * scale}px, ${-rect.y * scale}px)`,
          }}
        />
        <div className="crop-guide" aria-hidden="true" />
      </div>
      <label className="crop-zoom">
        <span className="field-label">Zoom</span>
        <input
          type="range"
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          value={zoom}
          onChange={(e) => setZoomKeepingCentre(Number(e.target.value))}
        />
      </label>
    </div>
  );
}
