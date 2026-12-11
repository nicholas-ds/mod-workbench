import { renderHook } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { useDockDrag } from "./useDockDrag";

const FLOOR = 447.444; // the width the author fixed the popup at; it may not shrink below this
const HEIGHT_FLOOR = 405.333; // the height the author fixed the popup at; it may not shrink below this

const openDock = (savedSize: Record<string, number> | null) => {
  if (savedSize === null) localStorage.removeItem("wb-dock-size");
  else localStorage.setItem("wb-dock-size", JSON.stringify(savedSize));
  const dock = document.createElement("div");
  renderHook(() => useDockDrag({ current: dock })).result.current.applyCollapsed(false);
  return dock;
};

afterEach(() => localStorage.clear());

it("a saved size below the floor opens at the floor width", () => {
  const dock = openDock({ w: 320, h: 400 });
  expect(dock.style.width).toBe(`${FLOOR}px`);
});

it("a saved size below the floor opens at the floor height", () => {
  const dock = openDock({ w: 320, h: 220 });
  expect(dock.style.height).toBe(`${HEIGHT_FLOOR}px`);
});

it("a saved size above the floors keeps its exact size", () => {
  const dock = openDock({ w: 752.306, h: 500 });
  expect(dock.style.width).toBe("752.306px");
  expect(dock.style.height).toBe("500px");
});

it("a first open with no saved size leaves the CSS width in charge", () => {
  const dock = openDock(null);
  expect(dock.style.width).toBe("");
});
