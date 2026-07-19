export type MosKitVariantEquipment = {
  id: string;
  slot: string;
  allowedItems: string;
  notes: string;
  sortOrder: number;
};

export type MosKitUniversalNote = {
  id: string;
  subtype: string;
  allowedItems: string;
  notes: string;
  sortOrder: number;
};

export type MosKitVariant = {
  id: string;
  displayName: string;
  aceCopy: string;
  notes: string;
  sortOrder: number;
  equipment: MosKitVariantEquipment[];
};

export type MosKit = {
  id: string;
  displayName: string;
  description: string;
  availableTo: string;
  cerReq: string;
  universalNotes: string;
  universalNoteRows: MosKitUniversalNote[];
  sortOrder: number;
  variants: MosKitVariant[];
};

export type MosKitInputUniversalNote = {
  id?: string;
  subtype: string;
  allowedItems: string;
  notes: string;
};

export type MosKitInputVariantEquipment = {
  id?: string;
  slot: string;
  allowedItems: string;
  notes: string;
};

export type MosKitInputVariant = {
  id?: string;
  displayName: string;
  aceCopy: string;
  notes: string;
  equipment: MosKitInputVariantEquipment[];
};

export type MosKitInput = {
  id?: string;
  displayName: string;
  description: string;
  availableTo: string;
  cerReq: string;
  universalNotes: string;
  universalNoteRows: MosKitInputUniversalNote[];
  variants: MosKitInputVariant[];
};

export type KitsResponse = {
  ok: boolean;
  kits?: MosKit[];
  kit?: MosKit;
  message?: string;
};
