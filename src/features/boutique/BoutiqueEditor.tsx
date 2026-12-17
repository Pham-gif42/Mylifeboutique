// Stage 3: the boutique editor.
// Two ways to arrange, both touch friendly:
//  - drag an item from the tray or a shelf onto a spot;
//  - tap an item to pick it up, then tap a spot to put it down.
// Changes stay in a draft until "Save"; Undo and Reset work on that draft.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import type { BoutiqueRoom, FurnitureConfig } from '../../domain/types';
import {
  AWNING_COLORS,
  FLOOR_COLORS,
  WALL_COLORS,
  arrangementOf,
  clearAll,
  occupantOf,
  placeAt,
  removeItem,
  sameArrangement,
  slotOf,
} from '../../domain/arrangement';
import type { Arrangement } from '../../domain/arrangement';
import { THEMES, layoutById } from '../../domain/themes';
import { useStore } from '../../state/AppStore';
import { Icon } from '../../ui/components/Icon';
import { MiniatureImage } from '../../ui/components/MiniatureImage';
import { ConfirmInline } from '../../ui/components/Sheet';
import { BoutiqueStage } from './BoutiqueStage';

const MAX_HISTORY = 60;
const DRAG_THRESHOLD = 8; // px of movement before a press becomes a drag

interface DragState {
  id: string;
  pointerId: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  active: boolean;
  fromShelf: boolean;
}

export function BoutiqueEditor() {
  const { state, actions } = useStore();
  const room = state.room as BoutiqueRoom;
  const saved = useMemo(() => arrangementOf(room), [room]);
  const layout = layoutById(room.layoutId);

  const [draft, setDraft] = useState<Arrangement>(saved);
  const [past, setPast] = useState<Arrangement[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [panel, setPanel] = useState<'items' | 'colours'>('items');
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [saving, setSaving] = useState(false);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [targetSlot, setTargetSlot] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const trayRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const suppressClick = useRef(false);

  const dirty = !sameArrangement(draft, saved);
  const placedIds = new Set(draft.placements.map((p) => p.collectibleId));
  const tray = state.collectibles.filter((c) => !placedIds.has(c.id));
  const selected = state.collectibles.find((c) => c.id === selectedId) ?? null;
  const selectedOnShelf = selectedId ? Boolean(slotOf(draft, selectedId)) : false;

  const commit = useCallback((next: Arrangement) => {
    setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), draftRef.current]);
    setDraft(next);
  }, []);

  const undo = () => {
    if (past.length === 0) return;
    setDraft(past[past.length - 1]);
    setPast(past.slice(0, -1));
    setSelectedId(null);
  };

  const reset = () => {
    commit(saved);
    setSelectedId(null);
  };

  const setFurniture = (patch: Partial<FurnitureConfig>) =>
    commit({ ...draftRef.current, furniture: { ...draftRef.current.furniture, ...patch } });

  // Tap logic: pick up, put down, swap.
  const tapSlot = (slotId: string) => {
    if (suppressClick.current) return;
    const occupant = occupantOf(draft, slotId);
    if (selectedId) {
      if (occupant === selectedId) {
        setSelectedId(null);
        return;
      }
      commit(placeAt(draft, selectedId, slotId));
      setSelectedId(null);
      return;
    }
    if (occupant) setSelectedId(occupant);
    else setHint(tray.length ? 'Pick an item from the tray first, then tap a spot.' : 'Every item is already on a shelf.');
  };

  const tapTrayItem = (id: string) => {
    if (suppressClick.current) return;
    setSelectedId((cur) => (cur === id ? null : id));
  };

  const takeOff = () => {
    if (!selectedId) return;
    commit(removeItem(draft, selectedId));
    setSelectedId(null);
  };

  useEffect(() => {
    if (!hint) return;
    const t = setTimeout(() => setHint(null), 2600);
    return () => clearTimeout(t);
  }, [hint]);

  // ---- Drag and drop (pointer events work for touch, pen and mouse) ----

  const nearestSlot = (x: number, y: number): string | null => {
    const el = stageRef.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (x < r.left || x > r.right || y < r.top || y > r.bottom) return null;
    let best: string | null = null;
    let bestDist = Infinity;
    for (const s of layout.slots) {
      const w = (s.size / 100) * r.width;
      const cx = r.left + (s.x / 100) * r.width;
      const cy = r.top + (s.y / 100) * r.height - w / 2;
      const d = Math.hypot(x - cx, y - cy);
      if (d < bestDist && d < w * 1.1) {
        best = s.id;
        bestDist = d;
      }
    }
    return best;
  };

  const overTray = (x: number, y: number) => {
    const r = trayRef.current?.getBoundingClientRect();
    return Boolean(r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);
  };

  const startPress = (e: ReactPointerEvent<HTMLElement>, id: string, fromShelf: boolean) => {
    if (e.button !== 0 || !e.isPrimary) return;
    const d: DragState = { id, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY, active: false, fromShelf };
    dragRef.current = d;
    suppressClick.current = false;
  };

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d || e.pointerId !== d.pointerId) return;
      const moved = Math.hypot(e.clientX - d.startX, e.clientY - d.startY);
      if (!d.active && moved < DRAG_THRESHOLD) return;
      if (!d.active) {
        d.active = true;
        setSelectedId(d.id);
      }
      e.preventDefault();
      d.x = e.clientX;
      d.y = e.clientY;
      setDrag({ ...d });
      setTargetSlot(nearestSlot(e.clientX, e.clientY));
    };
    const end = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d || e.pointerId !== d.pointerId) return;
      dragRef.current = null;
      if (d.active) {
        suppressClick.current = true;
        setTimeout(() => (suppressClick.current = false), 0);
        const slot = e.type === 'pointerup' ? nearestSlot(e.clientX, e.clientY) : null;
        if (slot) commit(placeAt(draftRef.current, d.id, slot));
        else if (e.type === 'pointerup' && d.fromShelf && overTray(e.clientX, e.clientY)) commit(removeItem(draftRef.current, d.id));
        setSelectedId(null);
      }
      setDrag(null);
      setTargetSlot(null);
    };
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
    // nearestSlot/overTray read refs only; commit is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [commit]);

  // Lock page scroll behind the editor.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const save = async () => {
    setSaving(true);
    await actions.saveArrangement(draft);
    setSaving(false);
    actions.closeSheet();
  };

  const leave = () => (dirty ? setConfirmLeave(true) : actions.closeSheet());

  const draftRoom: BoutiqueRoom = { ...room, placements: draft.placements, furniture: draft.furniture };
  const dragged = drag?.active ? state.collectibles.find((c) => c.id === drag.id) : null;

  return (
    <div className="editor" role="dialog" aria-modal="true" aria-label="Arrange your boutique">
      <header className="editor-head">
        <button type="button" className="btn btn-ghost" onClick={leave}>
          <span>Cancel</span>
        </button>
        <h2 className="editor-title">Arrange</h2>
        <button type="button" className="btn btn-primary" onClick={() => void save()} disabled={!dirty || saving}>
          <span>{saving ? 'Saving…' : 'Save'}</span>
        </button>
      </header>

      {confirmLeave && (
        <div className="editor-confirm">
          <ConfirmInline
            message="Leave without saving? Your changes to the boutique will be lost."
            confirmLabel="Discard changes"
            onCancel={() => setConfirmLeave(false)}
            onConfirm={actions.closeSheet}
          />
        </div>
      )}

      <div className="editor-stage">
        <BoutiqueStage
          room={draftRoom}
          boutiqueName={state.profile?.boutiqueName ?? ''}
          collectibles={state.collectibles}
          stageRef={stageRef}
          editing={{
            selectedId,
            targetSlot,
            onSlotTap: tapSlot,
            onItemPointerDown: (e, id) => startPress(e, id, true),
          }}
        />
      </div>

      <div className="editor-tools" role="toolbar" aria-label="Editing tools">
        <button type="button" className="tool" onClick={undo} disabled={past.length === 0}>
          <Icon name="undo" size={20} />
          <span>Undo</span>
        </button>
        <button type="button" className="tool" onClick={reset} disabled={!dirty}>
          <Icon name="reset" size={20} />
          <span>Reset</span>
        </button>
        <button
          type="button"
          className="tool"
          onClick={() => {
            commit(clearAll(draft));
            setSelectedId(null);
          }}
          disabled={draft.placements.length === 0}
        >
          <Icon name="shelf" size={20} />
          <span>Clear</span>
        </button>
        {selectedOnShelf && (
          <button type="button" className="tool tool-accent" onClick={takeOff}>
            <Icon name="close" size={20} />
            <span>Take off</span>
          </button>
        )}
      </div>

      <p className="editor-hint" role="status" aria-live="polite">
        {hint ??
          (selected
            ? `“${selected.name}” picked up. Tap a spot to put it there.`
            : 'Drag items onto the shelves, or tap one and then tap a spot.')}
      </p>

      <div className="editor-panel">
        <div className="seg" role="tablist" aria-label="Editor panels">
          <button type="button" role="tab" aria-selected={panel === 'items'} className={`seg-btn${panel === 'items' ? ' seg-on' : ''}`} onClick={() => setPanel('items')}>
            Items · {tray.length}
          </button>
          <button type="button" role="tab" aria-selected={panel === 'colours'} className={`seg-btn${panel === 'colours' ? ' seg-on' : ''}`} onClick={() => setPanel('colours')}>
            Colours
          </button>
        </div>

        {panel === 'items' ? (
          <div className="tray" ref={trayRef} aria-label="Items not on a shelf">
            {tray.length === 0 ? (
              <p className="muted small tray-empty">
                {state.collectibles.length === 0 ? 'No treasures yet.' : 'Everything is on display. Drag an item here to take it off.'}
              </p>
            ) : (
              tray.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`tray-item${selectedId === c.id ? ' tray-item-on' : ''}`}
                  aria-pressed={selectedId === c.id}
                  aria-label={c.name}
                  onClick={() => tapTrayItem(c.id)}
                  onPointerDown={(e) => startPress(e, c.id, false)}
                >
                  <MiniatureImage item={c} badge={false} />
                </button>
              ))
            )}
          </div>
        ) : (
          <div className="colours">
            <ColourRow label="Ready-made looks">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className="look"
                  onClick={() => commit({ ...draft, furniture: { ...t.furniture } })}
                  aria-label={t.label}
                  title={t.label}
                >
                  <span style={{ background: t.furniture.awning }} />
                  <span style={{ background: t.furniture.wall }} />
                </button>
              ))}
            </ColourRow>
            <ColourRow label="Awning">
              {AWNING_COLORS.map((c) => (
                <Swatch key={c} colour={c} on={draft.furniture.awning === c} onPick={() => setFurniture({ awning: c })} name="Awning" />
              ))}
            </ColourRow>
            <ColourRow label="Walls">
              {WALL_COLORS.map((c) => (
                <Swatch key={c} colour={c} on={draft.furniture.wall === c} onPick={() => setFurniture({ wall: c })} name="Wall" />
              ))}
            </ColourRow>
            <ColourRow label="Floor">
              {FLOOR_COLORS.map((c) => (
                <Swatch key={c} colour={c} on={draft.furniture.floor === c} onPick={() => setFurniture({ floor: c })} name="Floor" />
              ))}
            </ColourRow>
            <ColourRow label="Shelves">
              {(['oak', 'cream'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`chip${draft.furniture.shelf === s ? ' chip-on' : ''}`}
                  aria-pressed={draft.furniture.shelf === s}
                  onClick={() => setFurniture({ shelf: s })}
                >
                  {s === 'oak' ? 'Warm oak' : 'Cream'}
                </button>
              ))}
            </ColourRow>
          </div>
        )}
      </div>

      {dragged && drag && (
        <div className="drag-ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true">
          <MiniatureImage item={dragged} badge={false} />
        </div>
      )}
      <span className="sr-only" aria-live="polite">
        {dirty ? 'Unsaved changes' : ''}
      </span>
    </div>
  );
}

function ColourRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="colour-row">
      <span className="field-label">{label}</span>
      <div className="colour-options">{children}</div>
    </div>
  );
}

function Swatch({ colour, on, onPick, name }: { colour: string; on: boolean; onPick: () => void; name: string }) {
  return (
    <button
      type="button"
      className={`swatch-sm${on ? ' swatch-sm-on' : ''}`}
      style={{ background: colour }}
      aria-label={`${name} colour ${colour}`}
      aria-pressed={on}
      onClick={onPick}
    />
  );
}
