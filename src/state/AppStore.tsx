// The app store: one place that holds the user's data in memory and saves every change.
// Screens read `state` and call `actions`; they never touch IndexedDB directly.

import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import type { ReactNode } from 'react';
import type { BoutiqueRoom, CategoryId, Collectible, Collection, ID, ObjectKind, RealSize, ThemeId, UserProfile } from '../domain/types';
import { newId, nowISO } from '../domain/ids';
import { layoutById, themeById } from '../domain/themes';
import { firstFreeSlot, sanitize } from '../domain/arrangement';
import { autoPlace, SCENE_LIST, sceneById, sceneForKind } from '../domain/scenes';

const orderScenes = (rooms: BoutiqueRoom[]) =>
  [...rooms].sort((a, b) => SCENE_LIST.findIndex((s) => s.id === a.sceneId) - SCENE_LIST.findIndex((s) => s.id === b.sceneId));
import { createSceneDemo, createSceneRoom } from '../data/sceneDemos';
import type { Arrangement } from '../domain/arrangement';
import { localRepository as repo } from '../data/repositories';
import type { EncodedImage } from '../data/imageProcessing';
import type { Repository } from '../data/repositories';
import { requestPersistentStorage } from '../data/db';
import {
  createProfile,
  createRoom,
} from '../data/sampleData';

export type Tab = 'home' | 'collections' | 'capture' | 'profile';

export type Sheet =
  | { type: 'collectible'; id: ID }
  | { type: 'customize' }
  | { type: 'editor' }
  | { type: 'studio' }
  | { type: 'wrapped' }
  | null;

export type LibrarySort = 'newest' | 'oldest' | 'name' | 'category';

export interface LibraryFilter {
  sort: LibrarySort;
  category: CategoryId | 'all';
  favoritesOnly: boolean;
  query: string;
  collectionId: ID | null;
}

export interface AppState {
  status: 'loading' | 'ready' | 'error';
  error: string | null;
  profile: UserProfile | null;
  collectibles: Collectible[];
  collections: Collection[];
  room: BoutiqueRoom | null;
  /** The realistic rooms (wardrobe, beauty room …), in SCENE_LIST order. */
  scenes: BoutiqueRoom[];
  /** A scene id, or 'boutique' for the illustrated shop. */
  activeRoom: string;
  tab: Tab;
  sheet: Sheet;
  filter: LibraryFilter;
  toast: string | null;
}

const initialFilter: LibraryFilter = { sort: 'newest', category: 'all', favoritesOnly: false, query: '', collectionId: null };

const initialState: AppState = {
  status: 'loading',
  error: null,
  profile: null,
  collectibles: [],
  collections: [],
  room: null,
  scenes: [],
  activeRoom: 'wardrobe',
  tab: 'home',
  sheet: null,
  filter: initialFilter,
  toast: null,
};

type Action =
  | { type: 'hydrated'; profile: UserProfile | null; collectibles: Collectible[]; collections: Collection[]; room: BoutiqueRoom | null; scenes: BoutiqueRoom[] }
  | { type: 'sceneRoom'; room: BoutiqueRoom }
  | { type: 'activeRoom'; room: string }
  | { type: 'failed'; error: string }
  | { type: 'profile'; profile: UserProfile | null }
  | { type: 'collectibles'; collectibles: Collectible[] }
  | { type: 'collections'; collections: Collection[] }
  | { type: 'room'; room: BoutiqueRoom | null }
  | { type: 'tab'; tab: Tab }
  | { type: 'sheet'; sheet: Sheet }
  | { type: 'filter'; filter: Partial<LibraryFilter> }
  | { type: 'toast'; message: string | null }
  | { type: 'reset' };

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'hydrated':
      return { ...state, status: 'ready', profile: action.profile, collectibles: action.collectibles, collections: action.collections, room: action.room, scenes: action.scenes };
    case 'failed':
      return { ...state, status: 'error', error: action.error };
    case 'profile':
      return { ...state, profile: action.profile };
    case 'collectibles':
      return { ...state, collectibles: action.collectibles };
    case 'collections':
      return { ...state, collections: action.collections };
    case 'room':
      return { ...state, room: action.room };
    case 'sceneRoom': {
      const others = state.scenes.filter((r) => r.id !== action.room.id);
      return { ...state, scenes: orderScenes([...others, action.room]) };
    }
    case 'activeRoom':
      return { ...state, activeRoom: action.room };
    case 'tab':
      return { ...state, tab: action.tab, sheet: null };
    case 'sheet':
      return { ...state, sheet: action.sheet };
    case 'filter':
      return { ...state, filter: { ...state.filter, ...action.filter } };
    case 'toast':
      return { ...state, toast: action.message };
    case 'reset':
      return { ...initialState, status: 'ready' };
    default:
      return state;
  }
}

const byNewest = (a: Collectible, b: Collectible) =>
  b.collectedOn.localeCompare(a.collectedOn) || b.createdAt.localeCompare(a.createdAt);

export function createActions(get: () => AppState, dispatch: (a: Action) => void, r: Repository = repo) {
  const say = (message: string) => dispatch({ type: 'toast', message });

  /** Runs a save; if it fails, the in-memory state is left unchanged and the user is told. */
  const guarded = async (work: () => Promise<void>) => {
    try {
      await work();
    } catch (err) {
      console.error(err);
      say('Sorry, that change could not be saved on this device.');
    }
  };

  const setCollectibles = async (next: Collectible[]) => {
    dispatch({ type: 'collectibles', collectibles: [...next].sort(byNewest) });
  };

  const saveScene = async (room: BoutiqueRoom) => {
    const next = { ...room, updatedAt: nowISO() };
    await r.saveRoom(next);
    dispatch({ type: 'sceneRoom', room: next });
  };

  /** The realistic room this item is displayed in, if any. */
  const roomHolding = (id: ID) => get().scenes.find((x) => x.placements.some((p) => p.collectibleId === id)) ?? null;
  /** The realistic room that takes this kind of object. */
  const roomForKind = (kind: Collectible['objectKind']) => {
    const scene = sceneForKind(kind);
    return scene ? get().scenes.find((x) => x.sceneId === scene.id) ?? null : null;
  };
  const nounOf = (room: BoutiqueRoom | null) => sceneById(room?.sceneId)?.noun ?? 'room';

  /** Takes an item out of every realistic room it is in. */
  const removeFromScenes = async (ids: Set<ID>) => {
    for (const room of get().scenes) {
      if (room.placements.some((p) => ids.has(p.collectibleId))) {
        await saveScene({ ...room, placements: room.placements.filter((p) => !ids.has(p.collectibleId)) });
      }
    }
  };

  /** Puts an item in the room its kind belongs in. Returns that room's scene id, or null if there is no room or no space. */
  const autoPlaceInScene = async (item: Collectible): Promise<string | null> => {
    const room = roomForKind(item.objectKind);
    const scene = sceneById(room?.sceneId);
    if (!room || !scene || !item.objectKind) return null;
    const spot = autoPlace(scene, item.objectKind, room.placements);
    if (!spot) return null;
    await saveScene({ ...room, placements: [...room.placements, { slotId: spot.anchorId, collectibleId: item.id, offset: spot.offset }] });
    return scene.id;
  };

  const saveRoom = async (room: BoutiqueRoom) => {
    const next = { ...room, updatedAt: nowISO() };
    await r.saveRoom(next);
    dispatch({ type: 'room', room: next });
  };

  const api = {
    async load() {
      try {
        const snap = await r.loadSnapshot();
        let collectibles = snap.collectibles;
        const scenes: BoutiqueRoom[] = [];
        for (const scene of SCENE_LIST) {
          let room = snap.rooms.find((x) => x.sceneId === scene.id) ?? null;
          // Boutiques made before a room existed get it now (with its sample pieces in demo mode).
          if (snap.profile?.onboarded && !room) {
            if (snap.profile.demoMode) {
              const demo = createSceneDemo(scene.id, snap.profile.id);
              await r.saveCollectibles(demo.items);
              collectibles = [...collectibles, ...demo.items];
              room = demo.room;
            } else {
              room = createSceneRoom(scene.id, snap.profile.id);
            }
            await r.saveRoom(room);
          }
          if (room) scenes.push(room);
        }
        dispatch({
          type: 'hydrated',
          profile: snap.profile,
          collectibles: [...collectibles].sort(byNewest),
          collections: snap.collections,
          room: snap.rooms.find((x) => !x.sceneId) ?? null,
          scenes,
        });
      } catch (err) {
        dispatch({ type: 'failed', error: err instanceof Error ? err.message : 'Could not load your boutique.' });
      }
    },

    completeOnboarding(input: { boutiqueName: string; themeId: ThemeId; interests: CategoryId[]; withSamples: boolean }) {
      return guarded(async () => {
        const profile = createProfile(input);
        // Realistic direction: demo pieces live in the realistic rooms; the illustrated shop starts empty.
        const items: Collectible[] = [];
        const collections: Collection[] = [];
        const scenes: BoutiqueRoom[] = [];
        for (const scene of SCENE_LIST) {
          if (input.withSamples) {
            const demo = createSceneDemo(scene.id, profile.id);
            items.push(...demo.items);
            scenes.push(demo.room);
          } else {
            scenes.push(createSceneRoom(scene.id, profile.id));
          }
        }
        const room = createRoom(profile.id, input.themeId);
        await r.saveCollectibles(items);
        await r.saveRoom(room);
        for (const sr of scenes) await r.saveRoom(sr);
        await r.saveProfile(profile);
        void requestPersistentStorage();
        dispatch({ type: 'hydrated', profile, collectibles: items.sort(byNewest), collections, room, scenes });
        dispatch({ type: 'activeRoom', room: 'wardrobe' });
        dispatch({ type: 'tab', tab: 'home' });
      });
    },

    updateProfile(patch: Partial<UserProfile>) {
      return guarded(async () => {
        const current = get().profile;
        if (!current) return;
        const next = { ...current, ...patch };
        await r.saveProfile(next);
        dispatch({ type: 'profile', profile: next });
      });
    },

    updateCollectible(id: ID, patch: Partial<Collectible>) {
      return guarded(async () => {
        const list = get().collectibles;
        const current = list.find((c) => c.id === id);
        if (!current) return;
        const next = { ...current, ...patch, id, updatedAt: nowISO() };
        await r.saveCollectibles([next]);
        await setCollectibles(list.map((c) => (c.id === id ? next : c)));
      });
    },

    toggleFavorite(id: ID) {
      const c = get().collectibles.find((x) => x.id === id);
      if (c) return api.updateCollectible(id, { favorite: !c.favorite });
      return Promise.resolve();
    },

    deleteCollectible(id: ID) {
      return guarded(async () => {
        const s = get();
        const target = s.collectibles.find((c) => c.id === id);
        if (!target) return;
        const blobIds = [target.originalImage, target.generatedImage, target.framedImage, target.isolatedImage]
          .filter((img): img is Extract<NonNullable<Collectible['originalImage']>, { kind: 'blob' }> => img?.kind === 'blob')
          .map((img) => img.blobId)
          .filter((v, i, all) => all.indexOf(v) === i);
        const touched = s.collections
          .filter((cl) => cl.collectibleIds.includes(id))
          .map((cl) => ({
            ...cl,
            collectibleIds: cl.collectibleIds.filter((x) => x !== id),
            coverCollectibleId: cl.coverCollectibleId === id ? undefined : cl.coverCollectibleId,
          }));
        await r.deleteCollectible(id);
        await r.deleteBlobs(blobIds);
        await r.saveCollections(touched);
        if (s.room && s.room.placements.some((p) => p.collectibleId === id)) {
          await saveRoom({ ...s.room, placements: s.room.placements.filter((p) => p.collectibleId !== id) });
        }
        await removeFromScenes(new Set([id]));
        dispatch({ type: 'collections', collections: s.collections.map((cl) => touched.find((t) => t.id === cl.id) ?? cl) });
        await setCollectibles(get().collectibles.filter((c) => c.id !== id));
        dispatch({ type: 'sheet', sheet: null });
        say(`“${target.name}” was deleted.`);
      });
    },

    /** Puts an item on the first free shelf slot. Full drag-and-drop editing comes in Stage 3. */
    placeInBoutique(id: ID) {
      return guarded(async () => {
        const room = get().room;
        if (!room) return;
        if (room.placements.some((p) => p.collectibleId === id)) return;
        const taken = new Set(room.placements.map((p) => p.slotId));
        const free = layoutById(room.layoutId).slots.find((s) => !taken.has(s.id));
        if (!free) {
          say('Your shelves are full. Take something off first.');
          return;
        }
        await saveRoom({ ...room, placements: [...room.placements, { slotId: free.id, collectibleId: id }] });
        say('Placed in your boutique.');
      });
    },

    removeFromBoutique(id: ID) {
      return guarded(async () => {
        const room = get().room;
        if (!room) return;
        await saveRoom({ ...room, placements: room.placements.filter((p) => p.collectibleId !== id) });
        say('Taken off the shelf. It stays in your collection.');
      });
    },

    /**
     * Saves a new collectible from the capture flow: the original photo, the framed
     * square, and the details. Optionally puts it on the first free shelf spot.
     * Returns the new id, or null if saving failed.
     */
    async addCollectible(input: {
      name: string;
      category: CategoryId;
      collectedOn: string;
      notes: string;
      locationLabel: string;
      original: EncodedImage;
      framed: EncodedImage;
      ai?: EncodedImage | null;
      isolated?: EncodedImage | null;
      objectKind?: ObjectKind;
      realSize?: RealSize;
      favorite: boolean;
      place: boolean;
    }): Promise<string | null> {
      const id = newId('col');
      const originalId = newId('blob');
      const framedId = newId('blob');
      const aiId = input.ai ? newId('blob') : null;
      const isoId = input.isolated ? newId('blob') : null;
      const now = nowISO();
      try {
        await r.saveBlob({ id: originalId, ownerId: 'me', blob: input.original.blob, createdAt: now });
        await r.saveBlob({ id: framedId, ownerId: 'me', blob: input.framed.blob, createdAt: now });
        if (input.ai && aiId) await r.saveBlob({ id: aiId, ownerId: 'me', blob: input.ai.blob, createdAt: now });
        if (input.isolated && isoId) await r.saveBlob({ id: isoId, ownerId: 'me', blob: input.isolated.blob, createdAt: now });
        const framedRef = { kind: 'blob' as const, blobId: framedId, width: input.framed.width, height: input.framed.height, mime: input.framed.blob.type || 'image/jpeg' };
        const item: Collectible = {
          id,
          ownerId: 'me',
          name: input.name.trim() || 'Little treasure',
          category: input.category,
          originalImage: { kind: 'blob', blobId: originalId, width: input.original.width, height: input.original.height, mime: input.original.blob.type || 'image/jpeg' },
          generatedImage: input.ai && aiId ? { kind: 'blob', blobId: aiId, width: input.ai.width, height: input.ai.height, mime: input.ai.blob.type || 'image/png' } : framedRef,
          framedImage: framedRef,
          isolatedImage: input.isolated && isoId ? { kind: 'blob', blobId: isoId, width: input.isolated.width, height: input.isolated.height, mime: 'image/png' } : undefined,
          objectKind: input.objectKind,
          realSize: input.realSize,
          artSource: input.ai ? 'ai' : 'photo-cutout',
          style: 'replica',
          generationStatus: input.ai ? 'done' : 'none',
          collectedOn: input.collectedOn,
          notes: input.notes.trim(),
          location: input.locationLabel.trim() ? { label: input.locationLabel.trim() } : undefined,
          favorite: input.favorite,
          privacy: 'private',
          createdAt: now,
          updatedAt: now,
        };
        await r.saveCollectibles([item]);
        await setCollectibles([item, ...get().collectibles]);
        let placed = false;
        let inScene: string | null = null;
        if (input.ai && input.place) inScene = await autoPlaceInScene(item);
        const room = get().room;
        if (input.place && room && !input.ai) {
          const a = { placements: room.placements, furniture: room.furniture };
          const slot = firstFreeSlot(a, layoutById(room.layoutId));
          if (slot) {
            await saveRoom({ ...room, placements: [...room.placements, { slotId: slot, collectibleId: id }] });
            placed = true;
          }
        }
        if (inScene) dispatch({ type: 'activeRoom', room: inScene });
        say(inScene ? `Saved and placed in your ${sceneById(inScene)?.noun ?? 'room'}.` : placed ? 'Saved and placed in your boutique.' : input.place ? 'Saved. Your shelves are full, so it waits in your collection.' : 'Saved to your collection.');
        return id;
      } catch (err) {
        console.error(err);
        await r.deleteBlobs([originalId, framedId, ...(aiId ? [aiId] : []), ...(isoId ? [isoId] : [])]).catch(() => undefined);
        const quota = err instanceof DOMException && err.name === 'QuotaExceededError';
        say(quota ? 'This device is out of space for photos. Free some space and try again.' : 'Sorry, the photo could not be saved on this device.');
        return null;
      }
    },

    /** The random id that counts free AI miniatures for this device. Created on first use. */
    async aiDeviceId(): Promise<string> {
      const p = get().profile;
      if (p?.aiDeviceId) return p.aiDeviceId;
      const id = newId('dev').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
      if (p) {
        const next = { ...p, aiDeviceId: id };
        await r.saveProfile(next);
        dispatch({ type: 'profile', profile: next });
      }
      return id;
    },

    setAiConsent(allowed: boolean) {
      return api.updateProfile({ privacy: { ...(get().profile?.privacy ?? { defaultPrivacy: 'private' }), aiProcessingConsent: allowed } });
    },

    /** The isolated object if there is one, otherwise the framed square: the input for a replica. */
    async replicaInputFor(id: ID): Promise<Blob | null> {
      const c = get().collectibles.find((x) => x.id === id);
      if (c?.isolatedImage?.kind === 'blob') {
        const b = await r.getBlob(c.isolatedImage.blobId);
        if (b) return b.blob;
      }
      return api.framedBlobFor(id);
    },

    /** The square photo an item's miniature is made from. */
    async framedBlobFor(id: ID): Promise<Blob | null> {
      const c = get().collectibles.find((x) => x.id === id);
      if (!c) return null;
      const ref = c.framedImage ?? (c.artSource === 'photo-cutout' ? c.generatedImage : undefined);
      if (ref?.kind !== 'blob') return null;
      return (await r.getBlob(ref.blobId))?.blob ?? null;
    },

    /** Replaces an item's picture with a new AI miniature, keeping the framed photo for next time. */
    applyMiniature(id: ID, ai: EncodedImage) {
      return guarded(async () => {
        const c = get().collectibles.find((x) => x.id === id);
        if (!c) return;
        const blobId = newId('blob');
        await r.saveBlob({ id: blobId, ownerId: 'me', blob: ai.blob, createdAt: nowISO() });
        const framed = c.framedImage ?? (c.artSource === 'photo-cutout' ? c.generatedImage : undefined);
        const oldAi = c.artSource === 'ai' && c.generatedImage?.kind === 'blob' && c.generatedImage.blobId !== (framed?.kind === 'blob' ? framed.blobId : '') ? c.generatedImage.blobId : null;
        await api.updateCollectible(id, {
          generatedImage: { kind: 'blob', blobId, width: ai.width, height: ai.height, mime: ai.blob.type || 'image/png' },
          framedImage: framed,
          artSource: 'ai',
          style: 'replica',
          generationStatus: 'done',
        });
        if (oldAi) await r.deleteBlobs([oldAi]);
        const updated = get().collectibles.find((x) => x.id === id);
        if (updated && !roomHolding(id)) {
          const placedIn = await autoPlaceInScene(updated);
          if (placedIn) say(`Your replica is in the ${sceneById(placedIn)?.noun ?? 'room'}.`);
        }
      });
    },

    /** Goes back to the framed photo and removes the AI picture. */
    showFramedPhoto(id: ID) {
      return guarded(async () => {
        const c = get().collectibles.find((x) => x.id === id);
        if (!c || c.artSource !== 'ai' || !c.framedImage) return;
        const aiBlob = c.generatedImage?.kind === 'blob' ? c.generatedImage.blobId : null;
        await api.updateCollectible(id, { generatedImage: c.framedImage, artSource: 'photo-cutout', generationStatus: 'none' });
        if (aiBlob) await r.deleteBlobs([aiBlob]);
        // A square photo can't hang on a rail or stand on a shelf, so it leaves its room.
        await removeFromScenes(new Set([id]));
        say('Showing your photo again.');
      });
    },

    /** Moves an item to a spot along a rail, shelf or table in the room it is in. */
    moveInScene(id: ID, anchorId: string, offset: number) {
      return guarded(async () => {
        const room = roomHolding(id);
        if (!room) return;
        const others = room.placements.filter((p) => p.collectibleId !== id);
        await saveScene({ ...room, placements: [...others, { slotId: anchorId, collectibleId: id, offset }] });
      });
    },

    removeFromScene(id: ID) {
      return guarded(async () => {
        const room = roomHolding(id);
        if (!room) return;
        await saveScene({ ...room, placements: room.placements.filter((p) => p.collectibleId !== id) });
        say(`Taken out of the ${nounOf(room)}. It stays in your collection.`);
      });
    },

    placeInScene(id: ID) {
      return guarded(async () => {
        const item = get().collectibles.find((c) => c.id === id);
        if (!item) return;
        const placedIn = await autoPlaceInScene(item);
        if (placedIn) dispatch({ type: 'activeRoom', room: placedIn });
        say(placedIn ? `Placed in your ${sceneById(placedIn)?.noun ?? 'room'}.` : `There’s no free spot for this in the ${nounOf(roomForKind(item.objectKind))}.`);
      });
    },

    setActiveRoom: (room: string) => dispatch({ type: 'activeRoom', room }),

    /** Saves the whole arrangement from the boutique editor in one write. */
    saveArrangement(a: Arrangement) {
      return guarded(async () => {
        const room = get().room;
        if (!room) return;
        const existing = new Set(get().collectibles.map((c) => c.id));
        const clean = sanitize(a, layoutById(room.layoutId), existing);
        await saveRoom({ ...room, placements: clean.placements, furniture: { ...clean.furniture } });
        say('Your boutique is saved.');
      });
    },

    setTheme(themeId: ThemeId) {
      return guarded(async () => {
        const { room, profile } = get();
        if (!room || !profile) return;
        await saveRoom({ ...room, themeId, furniture: { ...themeById(themeId).furniture } });
        const nextProfile = { ...profile, themeId };
        await r.saveProfile(nextProfile);
        dispatch({ type: 'profile', profile: nextProfile });
      });
    },

    createCollection(name: string) {
      return guarded(async () => {
        const trimmed = name.trim();
        if (!trimmed) return;
        const cl: Collection = { id: newId('cl'), ownerId: 'me', name: trimmed, description: '', collectibleIds: [], createdAt: nowISO() };
        await r.saveCollections([cl]);
        dispatch({ type: 'collections', collections: [...get().collections, cl] });
        say(`Collection “${trimmed}” created.`);
      });
    },

    renameCollection(id: ID, name: string) {
      return guarded(async () => {
        const trimmed = name.trim();
        const cl = get().collections.find((c) => c.id === id);
        if (!cl || !trimmed) return;
        const next = { ...cl, name: trimmed };
        await r.saveCollections([next]);
        dispatch({ type: 'collections', collections: get().collections.map((c) => (c.id === id ? next : c)) });
      });
    },

    deleteCollection(id: ID) {
      return guarded(async () => {
        await r.deleteCollection(id);
        dispatch({ type: 'collections', collections: get().collections.filter((c) => c.id !== id) });
        if (get().filter.collectionId === id) dispatch({ type: 'filter', filter: { collectionId: null } });
        say('Collection deleted. Its items are still in your library.');
      });
    },

    setCollectionCover(collectionId: ID, collectibleId: ID) {
      return guarded(async () => {
        const cl = get().collections.find((c) => c.id === collectionId);
        if (!cl || !cl.collectibleIds.includes(collectibleId)) return;
        const next = { ...cl, coverCollectibleId: collectibleId };
        await r.saveCollections([next]);
        dispatch({ type: 'collections', collections: get().collections.map((c) => (c.id === collectionId ? next : c)) });
        say(`Cover of “${cl.name}” updated.`);
      });
    },

    toggleInCollection(collectionId: ID, collectibleId: ID) {
      return guarded(async () => {
        const cl = get().collections.find((c) => c.id === collectionId);
        if (!cl) return;
        const has = cl.collectibleIds.includes(collectibleId);
        const ids = has ? cl.collectibleIds.filter((x) => x !== collectibleId) : [...cl.collectibleIds, collectibleId];
        const next = { ...cl, collectibleIds: ids, coverCollectibleId: cl.coverCollectibleId && ids.includes(cl.coverCollectibleId) ? cl.coverCollectibleId : ids[0] };
        await r.saveCollections([next]);
        dispatch({ type: 'collections', collections: get().collections.map((c) => (c.id === collectionId ? next : c)) });
      });
    },

    /** Removes all sample items and switches demo mode off. */
    removeSamples() {
      return guarded(async () => {
        const s = get();
        const sampleIds = new Set(s.collectibles.filter((c) => c.artSource === 'sample').map((c) => c.id));
        for (const id of sampleIds) await r.deleteCollectible(id);
        const collections = s.collections.map((cl) => ({ ...cl, collectibleIds: cl.collectibleIds.filter((x) => !sampleIds.has(x)) }));
        await r.saveCollections(collections);
        if (s.room) await saveRoom({ ...s.room, placements: s.room.placements.filter((p) => !sampleIds.has(p.collectibleId)) });
        await removeFromScenes(sampleIds);
        dispatch({ type: 'collections', collections });
        await setCollectibles(s.collectibles.filter((c) => !sampleIds.has(c.id)));
        if (s.profile) {
          const profile = { ...s.profile, demoMode: false };
          await r.saveProfile(profile);
          dispatch({ type: 'profile', profile });
        }
        say('Sample items removed.');
      });
    },

    async exportData(): Promise<Blob | null> {
      try {
        const data = await r.exportAll();
        return new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      } catch {
        say('Export failed. Please try again.');
        return null;
      }
    },

    deleteEverything() {
      return guarded(async () => {
        await r.wipe();
        dispatch({ type: 'reset' });
      });
    },

    go: (tab: Tab) => dispatch({ type: 'tab', tab }),
    openSheet: (sheet: Sheet) => dispatch({ type: 'sheet', sheet }),
    closeSheet: () => dispatch({ type: 'sheet', sheet: null }),
    setFilter: (filter: Partial<LibraryFilter>) => dispatch({ type: 'filter', filter }),
    clearToast: () => dispatch({ type: 'toast', message: null }),
    toast: say,
  };
  return api;
}

export type Actions = ReturnType<typeof createActions>;

const StoreContext = createContext<{ state: AppState; actions: Actions } | null>(null);

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const ref = useRef(state);
  ref.current = state;
  // Keep `get()` current even between a dispatch and the next render.
  const dispatchAndTrack = useCallback((a: Action) => {
    ref.current = reducer(ref.current, a);
    dispatch(a);
  }, []);
  const actions = useMemo(() => createActions(() => ref.current, dispatchAndTrack), [dispatchAndTrack]);

  useEffect(() => {
    void actions.load();
  }, [actions]);

  const value = useMemo(() => ({ state, actions }), [state, actions]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside <AppStoreProvider>');
  return ctx;
}
