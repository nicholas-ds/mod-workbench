import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { FloatingPanel } from "./FloatingPanel";

afterEach(cleanup);

function Harness(): JSX.Element {
  const [open, setOpen] = useState(false);
  return (<>
    <FloatingPanel open={open} onOpenChange={setOpen} className="test-panel"
      trigger={<button type="button" onClick={() => setOpen((value) => !value)}>open</button>}>
      <button type="button">inside</button>
    </FloatingPanel>
    <button type="button">outside</button>
  </>);
}

const openPanel = (): HTMLElement => {
  render(<Harness />);
  fireEvent.click(screen.getByText("open"));
  return document.querySelector(".test-panel") as HTMLElement;
};

it("opens from the trigger and keeps open on inside clicks", () => {
  const panel = openPanel();
  fireEvent.pointerDown(screen.getByText("inside"));
  fireEvent.click(screen.getByText("inside"));
  expect(panel).toBeTruthy();
  expect(screen.getByText("inside")).toBeTruthy();
});

it("closes on Escape and returns focus to the trigger", () => {
  openPanel();
  fireEvent.keyDown(document, { key: "Escape" });
  expect(document.querySelector(".test-panel")).toBeNull();
  expect(document.activeElement).toBe(screen.getByText("open"));
});

it("closes on a pointer down outside the panel", () => {
  openPanel();
  fireEvent.pointerDown(screen.getByText("outside"));
  expect(document.querySelector(".test-panel")).toBeNull();
});
