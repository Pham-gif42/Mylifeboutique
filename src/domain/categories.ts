import type { CategoryId } from './types';

export interface CategoryInfo {
  id: CategoryId;
  label: string;
  /** Soft colour used for chips and empty states. */
  tint: string;
}

export const CATEGORIES: CategoryInfo[] = [
  { id: 'beauty', label: 'Beauty', tint: '#F4D6DA' },
  { id: 'fashion', label: 'Fashion', tint: '#EFD9CC' },
  { id: 'drinks', label: 'Coffee & drinks', tint: '#DCE5CF' },
  { id: 'food', label: 'Food', tint: '#F7E5AC' },
  { id: 'flowers', label: 'Flowers & plants', tint: '#E3EAD6' },
  { id: 'books', label: 'Books', tint: '#E6DCD3' },
  { id: 'travel', label: 'Travel', tint: '#D9E4EA' },
  { id: 'jewelry', label: 'Jewelry', tint: '#F3E6C6' },
  { id: 'gifts', label: 'Gifts', tint: '#F2D4D9' },
  { id: 'memories', label: 'Little memories', tint: '#EDE3EF' },
];

export const categoryLabel = (id: CategoryId): string =>
  CATEGORIES.find((c) => c.id === id)?.label ?? id;

export const categoryTint = (id: CategoryId): string =>
  CATEGORIES.find((c) => c.id === id)?.tint ?? '#EEE';
