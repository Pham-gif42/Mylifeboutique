// Demo pieces for the realistic rooms. They are code-rendered stand-ins (see tools/miniatures),
// labelled "Sample" in the app; real replicas come from the user's own photos.

import type { BoutiqueRoom, CategoryId, Collectible, ObjectKind } from '../domain/types';
import { newId, nowISO, shiftDate, todayLocal } from '../domain/ids';
import { SCENES } from '../domain/scenes';
import { themeById } from '../domain/themes';

interface DemoSeed {
  file: string;
  w: number;
  h: number;
  name: string;
  kind: ObjectKind;
  category: CategoryId;
  heightCm: number;
  widthCm: number;
  anchor: string;
  offset: number;
  daysAgo: number;
  notes: string;
  favorite?: boolean;
}

const WARDROBE_SEEDS: DemoSeed[] = [
  { file: 'coat-camel', w: 588, h: 1190, name: 'Camel wool coat', kind: 'outerwear', category: 'fashion', heightCm: 100, widthCm: 50, anchor: 'rail', offset: 0.1, daysAgo: 20, notes: 'Sample: the coat for every cold morning.' },
  { file: 'shirt-striped', w: 544, h: 683, name: 'Striped cotton shirt', kind: 'top', category: 'fashion', heightCm: 66, widthCm: 52, anchor: 'rail', offset: 0.32, daysAgo: 9, notes: 'Sample: crisp and easy, rolled-up sleeves.' },
  { file: 'dress-floral', w: 617, h: 1354, name: 'Blue floral tea dress', kind: 'dress', category: 'fashion', heightCm: 108, widthCm: 48, anchor: 'rail', offset: 0.6, daysAgo: 3, notes: 'Sample: worn to a garden party in June.', favorite: true },
  { file: 'cardigan-knit', w: 544, h: 884, name: 'Cream cable cardigan', kind: 'top', category: 'fashion', heightCm: 74, widthCm: 46, anchor: 'rail', offset: 0.9, daysAgo: 14, notes: 'Sample: soft, warm, a little oversized.' },
  { file: 'bag-tan-satchel', w: 635, h: 564, name: 'Tan leather satchel', kind: 'bag', category: 'fashion', heightCm: 27, widthCm: 31, anchor: 'bag-shelf', offset: 0.25, daysAgo: 6, notes: 'Sample: hand-stitched, gets better with age.', favorite: true },
  { file: 'bag-black-quilted', w: 517, h: 602, name: 'Black quilted chain bag', kind: 'bag', category: 'fashion', heightCm: 30, widthCm: 25, anchor: 'bag-shelf', offset: 0.72, daysAgo: 25, notes: 'Sample: for evenings out.' },
  { file: 'shoes-nude-pumps', w: 700, h: 299, name: 'Nude patent pumps', kind: 'shoes', category: 'fashion', heightCm: 12, widthCm: 28, anchor: 'shoe-shelf', offset: 0.28, daysAgo: 11, notes: 'Sample: the heels from a friend’s wedding.' },
  { file: 'shoes-white-sneakers', w: 784, h: 276, name: 'White leather sneakers', kind: 'shoes', category: 'fashion', heightCm: 11, widthCm: 31, anchor: 'shoe-shelf', offset: 0.74, daysAgo: 2, notes: 'Sample: every-day, every-where.' },
];

const BEAUTY_SEEDS: DemoSeed[] = [
  { file: 'perfume-rose', w: 412, h: 513, name: 'Rose perfume', kind: 'bottle', category: 'beauty', heightCm: 10, widthCm: 8, anchor: 'vanity', offset: 0.14, daysAgo: 4, notes: 'Sample: a birthday present, saved for special days.', favorite: true },
  { file: 'perfume-amber', w: 323, h: 563, name: 'Amber eau de parfum', kind: 'bottle', category: 'beauty', heightCm: 11, widthCm: 6.2, anchor: 'vanity', offset: 0.34, daysAgo: 18, notes: 'Sample: warm and a little smoky, for winter evenings.' },
  { file: 'cream-jar', w: 400, h: 288, name: 'Night cream', kind: 'cosmetic', category: 'beauty', heightCm: 5.5, widthCm: 7.5, anchor: 'vanity', offset: 0.6, daysAgo: 8, notes: 'Sample: the last step before sleep.' },
  { file: 'lipstick-red', w: 117, h: 429, name: 'Red lipstick', kind: 'cosmetic', category: 'beauty', heightCm: 8.5, widthCm: 2.1, anchor: 'vanity', offset: 0.8, daysAgo: 1, notes: 'Sample: one swipe and ready.' },
  { file: 'serum-dropper', w: 193, h: 538, name: 'Vitamin C serum', kind: 'bottle', category: 'beauty', heightCm: 10.5, widthCm: 3.6, anchor: 'shelf-left-top', offset: 0.5, daysAgo: 12, notes: 'Sample: every morning, three drops.' },
  { file: 'nail-polish', w: 193, h: 413, name: 'Cherry nail polish', kind: 'cosmetic', category: 'beauty', heightCm: 8, widthCm: 3.6, anchor: 'shelf-right-low', offset: 0.5, daysAgo: 22, notes: 'Sample: the colour from a holiday.' },
];

const SEEDS: Record<string, DemoSeed[]> = { wardrobe: WARDROBE_SEEDS, beauty: BEAUTY_SEEDS };

/** Sample pieces for one room, already placed. */
export function createSceneDemo(sceneId: string, ownerId: string): { items: Collectible[]; room: BoutiqueRoom } {
  const today = todayLocal();
  const now = nowISO();
  const placements: BoutiqueRoom['placements'] = [];
  const items = (SEEDS[sceneId] ?? []).map((s) => {
    const id = newId('col');
    placements.push({ slotId: s.anchor, collectibleId: id, offset: s.offset });
    const item: Collectible = {
      id,
      ownerId,
      name: s.name,
      category: s.category,
      generatedImage: { kind: 'asset', src: `./miniatures/${s.file}.webp`, width: s.w, height: s.h },
      artSource: 'sample',
      style: 'replica',
      generationStatus: 'none',
      objectKind: s.kind,
      realSize: { heightCm: s.heightCm, widthCm: s.widthCm, source: 'default' },
      collectedOn: shiftDate(today, -s.daysAgo),
      notes: s.notes,
      favorite: Boolean(s.favorite),
      privacy: 'private',
      createdAt: now,
      updatedAt: now,
    };
    return item;
  });
  return { items, room: createSceneRoom(sceneId, ownerId, placements) };
}

export function createSceneRoom(sceneId: string, ownerId: string, placements: BoutiqueRoom['placements'] = []): BoutiqueRoom {
  return {
    id: `room_${sceneId}`,
    ownerId,
    name: SCENES[sceneId]?.name ?? sceneId,
    layoutId: 'scene',
    sceneId,
    themeId: 'rose',
    furniture: { ...themeById('rose').furniture },
    placements,
    privacy: 'private',
    updatedAt: nowISO(),
  };
}
