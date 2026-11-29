import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Board, BoardItem } from "../../api/queries";
import itemViewSource from "./ItemView.tsx?raw";
import { Whiteboard, WhiteboardProps } from "./Whiteboard";

afterEach(cleanup);

const items: readonly BoardItem[] = [
  { file: "a.html", caption: "Alpha", group: null, url: "/files/a.html", kind: "html" },
  { file: "b.html", caption: "Beta", group: null, url: "/files/b.html", kind: "html" },
  { file: "c.png", caption: "Gamma", group: null, url: "/files/c.png", kind: "image" },
];

const board: Board = {
  id: "b1", title: "Board", raised_by: "opus", created: "2026-11-29", tags: [], state: "open",
  permanent: false, stale: null, body: "", items, questions: [], resolved: [], answers: [],
};

const base: WhiteboardProps = { mod: "demo", board, selected: 0, linked: null, onSelect: () => {} };

function view(props: WhiteboardProps): JSX.Element {
  return (
    <QueryClientProvider client={new QueryClient()}>
      <Whiteboard {...props} />
    </QueryClientProvider>
  );
}

it("renders one tab per item", () => {
  const { container } = render(view(base));
  expect(container.querySelectorAll(".stage-tab")).toHaveLength(3);
  expect(screen.getByRole("button", { name: "Beta" })).toBeTruthy();
});

it("clicks a tab and calls onSelect with its index", () => {
  const onSelect = vi.fn();
  render(view({ ...base, onSelect }));
  fireEvent.click(screen.getByRole("button", { name: "Beta" }));
  expect(onSelect).toHaveBeenCalledWith(1);
});

it("keeps the same iframe node when items are re-rendered", () => {
  const { container, rerender } = render(view(base));
  const frame = container.querySelector("iframe");
  rerender(view({ ...base, board: { ...board, items: [...items] } }));
  expect(container.querySelector("iframe")).toBe(frame);
});

it("sandboxes frames without granted powers", () => {
  expect(itemViewSource).toContain("sandbox");
  expect(itemViewSource).not.toContain("allow-same-origin");
  expect(itemViewSource).not.toContain("allow-scripts");
});
