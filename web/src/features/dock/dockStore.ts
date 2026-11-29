import { create } from "zustand";

const COLLAPSED_KEY = "wb-dock-collapsed";
interface DockState {
  readonly collapsed: boolean;
  readonly pickedLabel: string | null;
  readonly folderRequest: string | null;
  setCollapsed(collapsed: boolean): void;
  pick(label: string): void;
  openLabel(label: string): void;
  openFolder(folder: string): void;
  resetPick(): void;
}

function readCollapsed(): boolean { try { return localStorage.getItem(COLLAPSED_KEY) !== "0"; } catch { return false; } }
function storeCollapsed(collapsed: boolean): void { try { localStorage.setItem(COLLAPSED_KEY, collapsed ? "1" : "0"); } catch { /* storage unavailable: the state is not kept */ } }

export const useDockStore = create<DockState>((set) => ({
  collapsed: readCollapsed(),
  pickedLabel: null,
  folderRequest: null,
  setCollapsed: (collapsed) => { storeCollapsed(collapsed); set({ collapsed }); },
  pick: (label) => set({ pickedLabel: label }),
  openLabel: (label) => { storeCollapsed(false); set({ collapsed: false, pickedLabel: label }); },
  openFolder: (folder) => { storeCollapsed(false); set({ collapsed: false, folderRequest: folder }); },
  resetPick: () => set({ pickedLabel: null }),
}));
