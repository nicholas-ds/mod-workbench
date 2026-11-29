import { create } from "zustand";

export type FlashKind = "ok" | "failed";

export interface Flash {
  readonly text: string;
  readonly kind: FlashKind;
  readonly serial: number;
}

interface NoticeState {
  readonly notice: string;
  readonly flash: Flash | null;
  showNotice: (text: string) => void;
  showFlash: (text: string, kind: FlashKind) => void;
  clearFlash: () => void;
}

export const useNoticeStore = create<NoticeState>((set, get) => ({
  notice: "",
  flash: null,
  showNotice: (notice) => set({ notice }),
  showFlash: (text, kind) => set({ flash: { text, kind, serial: (get().flash?.serial ?? 0) + 1 } }),
  clearFlash: () => set({ flash: null }),
}));
