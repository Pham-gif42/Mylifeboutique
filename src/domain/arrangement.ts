// Pure rules for arranging items in a room. No React, no storage: easy to test.

import type { BoutiqueRoom, FurnitureConfig, ID, Placement, RoomLayout } from './types';

export interface Arrangement {
  placements: Placement[];
  furniture: FurnitureConfig;
}

export const arrangementOf = (room: BoutiqueRoom): Arrangement => ({
  placements: room.placements.map((p) => ({ ...p })),
  furniture: { ...room.furniture },
});

export const slotOf = (a: Arrangement, collectibleId: ID): string | undefined =>
  a.placements.find((p) => p.collectibleId === collectibleId)?.slotId;

export const occupantOf = (a: Arrangement, slotId: string): ID | undefined =>
  a.placements.find((p) => p.slotId === slotId)?.collectibleId;

/**
 * Puts an item into a slot.
 * - Item already on another shelf: it moves.
 * - Slot already taken: the two swap (or the occupant goes back to the tray
 *   when the incoming item came from the tray).
 */
export function placeAt(a: Arrangement, collectibleId: ID, slotId: string): Arrangement {
  const from = slotOf(a, collectibleId);
  if (from === slotId) return a;
  const occupant = occupantOf(a, slotId);
  const placements = a.placements.filter((p) => p.collectibleId !== collectibleId && p.slotId !== slotId);
  placements.push({ slotId, collectibleId });
  if (occupant && from) placements.push({ slotId: from, collectibleId: occupant });
  return { ...a, placements };
}

export const removeItem = (a: Arrangement, collectibleId: ID): Arrangement => ({
  ...a,
  placements: a.placements.filter((p) => p.collectibleId !== collectibleId),
});

export const clearAll = (a: Arrangement): Arrangement => ({ ...a, placements: [] });

/** First empty slot, in layout order (top shelf left to right, then down). */
export const firstFreeSlot = (a: Arrangement, layout: RoomLayout): string | undefined => {
  const taken = new Set(a.placements.map((p) => p.slotId));
  return layout.slots.find((s) => !taken.has(s.id))?.id;
};

/** Drops placements that point at deleted items or slots the layout no longer has. */
export function sanitize(a: Arrangement, layout: RoomLayout, existingIds: Set<ID>): Arrangement {
  const slotIds = new Set(layout.slots.map((s) => s.id));
  const seenSlots = new Set<string>();
  const seenItems = new Set<ID>();
  const placements = a.placements.filter((p) => {
    const ok = slotIds.has(p.slotId) && existingIds.has(p.collectibleId) && !seenSlots.has(p.slotId) && !seenItems.has(p.collectibleId);
    if (ok) {
      seenSlots.add(p.slotId);
      seenItems.add(p.collectibleId);
    }
    return ok;
  });
  return { ...a, placements };
}

export const sameArrangement = (x: Arrangement, y: Arrangement): boolean => {
  const key = (a: Arrangement) =>
    JSON.stringify([
      [...a.placements].sort((p, q) => p.slotId.localeCompare(q.slotId)),
      a.furniture.wall,
      a.furniture.floor,
      a.furniture.awning,
      a.furniture.shelf,
    ]);
  return key(x) === key(y);
};

/** Wall and floor colours offered in the editor, all from the brand palette family. */
export const WALL_COLORS = ['#F6E3DF', '#EEF0E3', '#FBF1D6', '#FFF8EE', '#EDE3EF', '#E3ECEF'];
export const FLOOR_COLORS = ['#E9D3C3', '#E2D8C6', '#E8D7BF', '#D9C3B0', '#CDBBA6', '#EADFD3'];
export const AWNING_COLORS = ['#E8B4BA', '#D68C9B', '#BBC6A8', '#F2D98E', '#A77D64', '#C9D7E0'];
