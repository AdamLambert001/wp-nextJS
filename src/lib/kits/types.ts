export type MosKitVariant = {
  id: string;
  displayName: string;
  aceCopy: string;
  sortOrder: number;
};

export type MosKit = {
  id: string;
  displayName: string;
  description: string;
  availableTo: string;
  cerReq: string;
  sortOrder: number;
  variants: MosKitVariant[];
};

export type MosKitInputVariant = {
  id?: string;
  displayName: string;
  aceCopy: string;
};

export type MosKitInput = {
  id?: string;
  displayName: string;
  description: string;
  availableTo: string;
  cerReq: string;
  variants: MosKitInputVariant[];
};

export type KitsResponse = {
  ok: boolean;
  kits?: MosKit[];
  kit?: MosKit;
  message?: string;
};
