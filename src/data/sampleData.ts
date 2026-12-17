// Demo-mode content. Every item here has artSource 'sample' so the UI labels it.
// None of this is presented as an AI result.

import type { BoutiqueRoom, CategoryId, Collectible, Collection, ThemeId, UserProfile } from '../domain/types';
import { newId, nowISO, shiftDate, todayLocal } from '../domain/ids';
import { LITTLE_BOUTIQUE, themeById } from '../domain/themes';

interface SampleSeed {
  assetId: string;
  name: string;
  category: CategoryId;
  daysAgo: number;
  notes: string;
  location?: string;
  favorite?: boolean;
  slot?: string;
}

const SEEDS: SampleSeed[] = [
  { assetId: 'matcha', name: 'Strawberry matcha latte', category: 'drinks', daysAgo: 1, notes: 'Sample: the first warm drink after a long week.', location: 'Corner café', favorite: true, slot: 'table-1' },
  { assetId: 'perfume', name: 'Rose perfume', category: 'beauty', daysAgo: 3, notes: 'Sample: smells like a spring morning.', favorite: true, slot: 'shelf-1-2' },
  { assetId: 'lipstick', name: 'Everyday lipstick', category: 'beauty', daysAgo: 5, notes: 'Sample: the shade I always come back to.', slot: 'shelf-1-3' },
  { assetId: 'handbag', name: 'Little pink handbag', category: 'fashion', daysAgo: 9, notes: 'Sample: carried it to every brunch this month.', slot: 'shelf-2-1' },
  { assetId: 'croissant', name: 'Butter croissant', category: 'food', daysAgo: 2, notes: 'Sample: still warm from the oven.', slot: 'table-2' },
  { assetId: 'tulips', name: 'Pink tulips', category: 'flowers', daysAgo: 6, notes: 'Sample: a gift to myself from the market.', slot: 'shelf-3-4' },
  { assetId: 'books', name: 'Weekend reads', category: 'books', daysAgo: 12, notes: 'Sample: two novels and a rainy afternoon.', slot: 'shelf-2-4' },
  { assetId: 'ring', name: 'Little gold ring', category: 'jewelry', daysAgo: 20, notes: 'Sample: a birthday present I wear every day.', slot: 'shelf-2-2' },
  { assetId: 'postcard', name: 'Postcard from the sea', category: 'travel', daysAgo: 30, notes: 'Sample: a summer trip I never want to forget.', location: 'Seaside town', slot: 'shelf-3-1' },
  { assetId: 'giftbox', name: 'Gift from a friend', category: 'gifts', daysAgo: 15, notes: 'Sample: wrapped with a ribbon too pretty to open.' },
];

export function createProfile(input: {
  boutiqueName: string;
  themeId: ThemeId;
  interests: CategoryId[];
  withSamples: boolean;
}): UserProfile {
  return {
    id: 'me',
    displayName: '',
    boutiqueName: input.boutiqueName.trim() || 'My Little Boutique',
    themeId: input.themeId,
    interests: input.interests,
    privacy: { defaultPrivacy: 'private', aiProcessingConsent: false },
    subscription: 'free',
    onboarded: true,
    demoMode: input.withSamples,
    createdAt: nowISO(),
  };
}

export function createSampleCollectibles(ownerId: string): { items: Collectible[]; slots: Record<string, string> } {
  const today = todayLocal();
  const now = nowISO();
  const slots: Record<string, string> = {};
  const items = SEEDS.map((s) => {
    const id = newId('col');
    if (s.slot) slots[s.slot] = id;
    const item: Collectible = {
      id,
      ownerId,
      name: s.name,
      category: s.category,
      generatedImage: { kind: 'builtin', assetId: s.assetId },
      artSource: 'sample',
      style: 'clay',
      generationStatus: 'none',
      collectedOn: shiftDate(today, -s.daysAgo),
      notes: s.notes,
      location: s.location ? { label: s.location } : undefined,
      favorite: Boolean(s.favorite),
      privacy: 'private',
      createdAt: now,
      updatedAt: now,
    };
    return item;
  });
  return { items, slots };
}

export function createRoom(ownerId: string, themeId: ThemeId, slotMap: Record<string, string> = {}): BoutiqueRoom {
  return {
    id: 'room_main',
    ownerId,
    name: 'Little Boutique',
    layoutId: LITTLE_BOUTIQUE.id,
    themeId,
    furniture: { ...themeById(themeId).furniture },
    placements: Object.entries(slotMap).map(([slotId, collectibleId]) => ({ slotId, collectibleId })),
    privacy: 'private',
    updatedAt: nowISO(),
  };
}

export function createSampleCollection(ownerId: string, items: Collectible[]): Collection {
  const picks = items.filter((i) => ['drinks', 'food', 'books'].includes(i.category)).map((i) => i.id);
  return {
    id: newId('cl'),
    ownerId,
    name: 'Slow Sunday',
    description: 'Sample collection: the little things of a cosy day.',
    coverCollectibleId: picks[0],
    collectibleIds: picks,
    createdAt: nowISO(),
  };
}
