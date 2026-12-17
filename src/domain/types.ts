// Core data shapes for My Life Boutique.
// Every record carries ownerId so the same shapes can map onto cloud tables later (Stage 9).

export type ID = string;
export type ISODateTime = string; // e.g. 2026-12-17T10:30:00.000Z
export type ISODate = string; // e.g. 2026-12-17

export type Privacy = 'private' | 'friends' | 'public';

export type CategoryId =
  | 'beauty'
  | 'fashion'
  | 'drinks'
  | 'food'
  | 'flowers'
  | 'books'
  | 'travel'
  | 'jewelry'
  | 'gifts'
  | 'memories';

export type StyleId = 'clay' | 'watercolor' | 'premium3d' | 'sticker';

export type GenerationStatus = 'none' | 'queued' | 'generating' | 'done' | 'failed';

/** Where a collectible's artwork came from. 'sample' is always shown with a "Sample" badge. */
export type ArtSource = 'sample' | 'ai' | 'photo-cutout';

/** An image is either a built-in illustration or a Blob stored in the `blobs` store. */
export type ImageRef =
  | { kind: 'builtin'; assetId: string }
  | { kind: 'blob'; blobId: ID; width: number; height: number; mime: string };

export interface StoredBlob {
  id: ID;
  ownerId: ID;
  blob: Blob;
  createdAt: ISODateTime;
}

export interface UserProfile {
  id: ID;
  displayName: string;
  username?: string;
  avatarBlobId?: ID;
  boutiqueName: string;
  themeId: ThemeId;
  interests: CategoryId[];
  privacy: {
    defaultPrivacy: Privacy;
    /** Must be true before any photo is sent to an AI service (Stage 5). */
    aiProcessingConsent: boolean;
  };
  subscription: 'free' | 'premium';
  onboarded: boolean;
  /** Random id used only to count free AI miniatures per device. */
  aiDeviceId?: string;
  /** Demo mode means sample collectibles are present and labelled. */
  demoMode: boolean;
  createdAt: ISODateTime;
}

export interface Collectible {
  id: ID;
  ownerId: ID;
  name: string;
  category: CategoryId;
  originalImage?: ImageRef;
  generatedImage?: ImageRef;
  /** The square the user framed; the input for AI miniatures. */
  framedImage?: ImageRef;
  artSource: ArtSource;
  style: StyleId;
  generationStatus: GenerationStatus;
  /** The date the user says they collected it (not the record creation time). */
  collectedOn: ISODate;
  notes: string;
  location?: { label: string; lat?: number; lng?: number };
  favorite: boolean;
  recommendationUrl?: string;
  privacy: Privacy;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface Collection {
  id: ID;
  ownerId: ID;
  name: string;
  description: string;
  coverCollectibleId?: ID;
  collectibleIds: ID[];
  createdAt: ISODateTime;
}

export type ThemeId = 'rose' | 'sage' | 'butter';

export interface FurnitureConfig {
  wall: string;
  floor: string;
  awning: string;
  shelf: 'oak' | 'cream';
}

export interface Placement {
  slotId: string;
  collectibleId: ID;
}

export interface BoutiqueRoom {
  id: ID;
  ownerId: ID;
  name: string;
  /** Points at a layout template that defines the room's slots. */
  layoutId: string;
  themeId: ThemeId;
  furniture: FurnitureConfig;
  placements: Placement[];
  privacy: Privacy;
  updatedAt: ISODateTime;
}

/** A position on the stage, in percent of the stage's width/height. */
export interface PlacementSlot {
  id: string;
  x: number; // centre, % of width
  y: number; // bottom edge (the surface the item stands on), % of height
  size: number; // item width, % of stage width
  z: number; // stacking order
  surface: 'shelf' | 'table' | 'window';
}

export interface RoomLayout {
  id: string;
  name: string;
  slots: PlacementSlot[];
}

export interface SocialComposition {
  id: ID;
  ownerId: ID;
  templateId: string;
  collectibleIds: ID[];
  title: string;
  background: string;
  layout: { collectibleId: ID; x: number; y: number; scale: number; rotation: number }[];
  size: { width: 1080; height: 1920 | 1350 | 1080 };
  createdAt: ISODateTime;
}

export interface GenerationJob {
  id: ID;
  userId: ID;
  inputBlobId: ID;
  style: StyleId;
  status: GenerationStatus;
  error?: { code: string; message: string };
  outputBlobId?: ID;
  creditsUsed: number;
  createdAt: ISODateTime;
}
