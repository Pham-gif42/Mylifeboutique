// Builds a monthly recap from the user's real items only. Nothing is estimated or invented:
// every number and line comes from collectibles dated in that month.

import type { CategoryId, Collectible } from './types';

export type YearMonth = string; // "2026-12"

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const monthOf = (c: Collectible): YearMonth => c.collectedOn.slice(0, 7);

export function monthLabel(ym: YearMonth): { month: string; year: string; full: string } {
  const [y, m] = ym.split('-').map(Number);
  const month = MONTH_NAMES[m - 1] ?? ym;
  return { month, year: String(y), full: `${month} ${y}` };
}

export function nextMonthName(ym: YearMonth): string {
  const [, m] = ym.split('-').map(Number);
  return MONTH_NAMES[m % 12];
}

/** Months that have at least one item, newest first. */
export function monthsWithItems(items: Collectible[]): YearMonth[] {
  return [...new Set(items.map(monthOf))].sort().reverse();
}

export interface MonthRecap {
  month: YearMonth;
  items: Collectible[]; // oldest first
  count: number;
  sampleCount: number;
  categories: { id: CategoryId; count: number }[]; // most first
  topCategory: { id: CategoryId; count: number; items: Collectible[] } | null;
  favorites: Collectible[];
  places: { label: string; count: number }[];
  memories: Collectible[]; // items with a written memory, longest first, max 3
  first: Collectible | null;
  last: Collectible | null;
  activeDays: number;
}

export function buildMonthRecap(all: Collectible[], month: YearMonth): MonthRecap {
  const items = all
    .filter((c) => monthOf(c) === month)
    .sort((a, b) => a.collectedOn.localeCompare(b.collectedOn) || a.createdAt.localeCompare(b.createdAt));

  const catCounts = new Map<CategoryId, number>();
  for (const c of items) catCounts.set(c.category, (catCounts.get(c.category) ?? 0) + 1);
  const categories = [...catCounts.entries()]
    .map(([id, count]) => ({ id, count }))
    .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));

  // A "top" category only means something when it holds more than one item.
  const top = categories[0] && categories[0].count >= 2 ? categories[0] : null;

  const placeCounts = new Map<string, { label: string; count: number }>();
  for (const c of items) {
    const label = c.location?.label.trim();
    if (!label) continue;
    const key = label.toLowerCase();
    const cur = placeCounts.get(key);
    placeCounts.set(key, { label: cur?.label ?? label, count: (cur?.count ?? 0) + 1 });
  }

  return {
    month,
    items,
    count: items.length,
    sampleCount: items.filter((c) => c.artSource === 'sample').length,
    categories,
    topCategory: top ? { ...top, items: items.filter((c) => c.category === top.id) } : null,
    favorites: items.filter((c) => c.favorite),
    places: [...placeCounts.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)),
    memories: items
      .filter((c) => c.notes.trim().length > 0)
      .sort((a, b) => b.notes.trim().length - a.notes.trim().length)
      .slice(0, 3),
    first: items[0] ?? null,
    last: items.length > 1 ? items[items.length - 1] : null,
    activeDays: new Set(items.map((c) => c.collectedOn)).size,
  };
}

export type RecapPage = 'cover' | 'category' | 'favorites' | 'places' | 'memories' | 'journey' | 'closing';

/** Only pages that have real content are shown. */
export function recapPages(r: MonthRecap): RecapPage[] {
  const pages: RecapPage[] = ['cover'];
  if (r.topCategory) pages.push('category');
  if (r.favorites.length) pages.push('favorites');
  if (r.places.length) pages.push('places');
  if (r.memories.length) pages.push('memories');
  if (r.first && r.last) pages.push('journey');
  pages.push('closing');
  return pages;
}
