// Repositories are the only code that knows *where* data lives.
// Screens and the app store call these; in Stage 9 a cloud-backed version
// can implement the same interface without any screen changing.

import type { BoutiqueRoom, Collectible, Collection, ID, StoredBlob, UserProfile } from '../domain/types';
import { clearAll, deleteMany, getAll, getOne, putMany, putOne } from './db';

export interface Snapshot {
  profile: UserProfile | null;
  collectibles: Collectible[];
  collections: Collection[];
  rooms: BoutiqueRoom[];
}

export interface Repository {
  loadSnapshot(): Promise<Snapshot>;
  saveProfile(p: UserProfile): Promise<void>;
  saveCollectibles(items: Collectible[]): Promise<void>;
  deleteCollectible(id: ID): Promise<void>;
  saveCollections(items: Collection[]): Promise<void>;
  deleteCollection(id: ID): Promise<void>;
  saveRoom(room: BoutiqueRoom): Promise<void>;
  saveBlob(b: StoredBlob): Promise<void>;
  getBlob(id: ID): Promise<StoredBlob | undefined>;
  deleteBlobs(ids: ID[]): Promise<void>;
  exportAll(): Promise<object>;
  wipe(): Promise<void>;
}

const PROFILE_KEY = 'me';

export const localRepository: Repository = {
  async loadSnapshot() {
    const [profileRows, collectibles, collections, rooms] = await Promise.all([
      getAll<UserProfile & { id: string }>('profile'),
      getAll<Collectible>('collectibles'),
      getAll<Collection>('collections'),
      getAll<BoutiqueRoom>('rooms'),
    ]);
    const profile = profileRows.find((p) => p.id === PROFILE_KEY) ?? null;
    return { profile, collectibles, collections, rooms };
  },
  saveProfile: (p) => putOne('profile', { ...p, id: PROFILE_KEY }),
  saveCollectibles: (items) => putMany('collectibles', items),
  deleteCollectible: (id) => deleteMany('collectibles', [id]),
  saveCollections: (items) => putMany('collections', items),
  deleteCollection: (id) => deleteMany('collections', [id]),
  saveRoom: (room) => putOne('rooms', room),
  saveBlob: (b) => putOne('blobs', b),
  getBlob: (id) => getOne<StoredBlob>('blobs', id),
  deleteBlobs: (ids) => deleteMany('blobs', ids),
  async exportAll() {
    const snap = await localRepository.loadSnapshot();
    const blobs = await getAll<StoredBlob>('blobs');
    return {
      app: 'My Life Boutique',
      exportedAt: new Date().toISOString(),
      schemaVersion: 1,
      ...snap,
      // Photos are listed by id and size; full image export comes with Stage 6.
      photos: blobs.map((b) => ({ id: b.id, bytes: b.blob.size, type: b.blob.type, createdAt: b.createdAt })),
    };
  },
  wipe: () => clearAll(),
};
