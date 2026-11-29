import { beforeEach, expect, it } from "vitest";
import { useDockStore } from "./dockStore";

beforeEach(() => {
  localStorage.removeItem("wb-dock-collapsed");
  useDockStore.setState({ collapsed: false, pickedLabel: null, folderRequest: null });
});

it("openLabel expands and picks", () => {
  useDockStore.getState().openLabel("pane: main");
  const state = useDockStore.getState();
  expect(state.collapsed).toBe(false);
  expect(state.pickedLabel).toBe("pane: main");
  expect(useDockStore.getState().folderRequest).toBeNull();
});

it("collapsed persists to localStorage", () => {
  useDockStore.getState().setCollapsed(true);
  expect(useDockStore.getState().collapsed).toBe(true);
  expect(localStorage.getItem("wb-dock-collapsed")).toBe("1");
  useDockStore.getState().setCollapsed(false);
  expect(localStorage.getItem("wb-dock-collapsed")).toBe("0");
});
