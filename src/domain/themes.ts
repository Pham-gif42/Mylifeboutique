import type { FurnitureConfig, RoomLayout, ThemeId } from './types';

export interface ThemeInfo {
  id: ThemeId;
  label: string;
  furniture: FurnitureConfig;
}

export const THEMES: ThemeInfo[] = [
  {
    id: 'rose',
    label: 'Powder rose',
    furniture: { wall: '#F6E3DF', floor: '#E9D3C3', awning: '#E8B4BA', shelf: 'oak' },
  },
  {
    id: 'sage',
    label: 'Soft sage',
    furniture: { wall: '#EEF0E3', floor: '#E2D8C6', awning: '#BBC6A8', shelf: 'cream' },
  },
  {
    id: 'butter',
    label: 'Butter café',
    furniture: { wall: '#FBF1D6', floor: '#E8D7BF', awning: '#F2D98E', shelf: 'oak' },
  },
];

export const themeById = (id: ThemeId): ThemeInfo => THEMES.find((t) => t.id === id) ?? THEMES[0];

/**
 * The single MVP room layout. Coordinates are percentages of a 4:5 stage.
 * Shelves sit at y = 38%, 55% and 72%; the display table top at 88%.
 */
const SHELF_YS = [38, 55, 72];
const SHELF_XS = [27, 42, 58, 73];

export const LITTLE_BOUTIQUE: RoomLayout = {
  id: 'little-boutique',
  name: 'Little Boutique',
  slots: [
    ...SHELF_YS.flatMap((y, row) =>
      SHELF_XS.map((x, col) => ({
        id: `shelf-${row + 1}-${col + 1}`,
        x,
        y,
        size: 14.5,
        z: 10 + row,
        surface: 'shelf' as const,
      })),
    ),
    { id: 'table-1', x: 40, y: 88.5, size: 17, z: 20, surface: 'table' },
    { id: 'table-2', x: 60, y: 88.5, size: 17, z: 20, surface: 'table' },
  ],
};

export const LAYOUTS: Record<string, RoomLayout> = { [LITTLE_BOUTIQUE.id]: LITTLE_BOUTIQUE };

export const layoutById = (id: string): RoomLayout => LAYOUTS[id] ?? LITTLE_BOUTIQUE;
