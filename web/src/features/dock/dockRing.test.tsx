import { MemoryRouter } from "react-router-dom";
import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DockFrame } from "./DockFrame";

const quietHandlers = { onDragOver: () => {}, onDragLeave: () => {}, onDrop: () => {} };

describe("dock ring", () => {
  it("starts the head drag without taking focus, and the pill still toggles", () => {
    const view = render(
      <MemoryRouter>
        <DockFrame dropping={false} dropHandlers={quietHandlers} headExtra={null}>
          <div className="dock-thread" />
        </DockFrame>
      </MemoryRouter>,
    );
    const native = { current: null as Event | null };
    view.container.addEventListener("pointerdown", (event) => { native.current = event; });
    const toggle = view.container.querySelector(".dock-toggle") as HTMLElement;
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    fireEvent.pointerDown(toggle);
    expect(native.current?.defaultPrevented).toBe(true);
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
  });
});
