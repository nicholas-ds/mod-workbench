import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { Board, BoardItem } from "../../api/queries";
import { BoardPage } from "./BoardPage";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const items: readonly BoardItem[] = [
  { file: "a.html", caption: "Alpha", group: null, url: "/files/a.html", kind: "html" },
  { file: "b.html", caption: "Beta", group: null, url: "/files/b.html", kind: "html" },
];

const board: Board = {
  id: "b1", title: "Fix the rail", raised_by: "opus", created: "2026-11-29", tags: ["ui"], state: "open",
  permanent: false, stale: null, body: "Board body text", items, questions: [], resolved: [], answers: [],
};

const LocationProbe = (): JSX.Element => {
  const location = useLocation();
  return <span data-testid="url">{location.pathname + location.search}</span>;
};

const renderPage = (): void => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/board/demo/b1"]}>
        <Routes>
          <Route path="/board/:mod/:id" element={<><BoardPage /><LocationProbe /></>} />
          <Route path="/section/mods" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>);
};

const boardResponse = (): Response => new Response(JSON.stringify(board), { status: 200 });

it("renders the title and chip from the mocked board", async () => {
  vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(boardResponse())));
  renderPage();
  expect(await screen.findByText("Fix the rail")).toBeTruthy();
  expect(screen.getByText("opus")).toBeTruthy();
});

it("writes ?item= when a stage tab is clicked", async () => {
  vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(boardResponse())));
  renderPage();
  await screen.findByText("Fix the rail");
  fireEvent.click(screen.getByRole("button", { name: "Beta" }));
  await waitFor(() => expect(screen.getByTestId("url").textContent).toBe("/board/demo/b1?item=1"));
});

it("posts close, disables the button and returns to /section/mods", async () => {
  const pending: Array<(value: Response) => void> = [];
  const posts: string[] = [];
  vi.stubGlobal("fetch", vi.fn((url: RequestInfo | URL, init?: RequestInit) => {
    if (init?.method === "POST") {
      posts.push(String(url));
      return new Promise<Response>((resolve) => { pending.push(resolve); });
    }
    return Promise.resolve(boardResponse());
  }));
  renderPage();
  fireEvent.click(await screen.findByText("Send answers"));
  await waitFor(() => expect(posts).toEqual(["/api/mods/demo/boards/b1/close"]));
  expect((screen.getByRole("button", { name: "Send answers" }) as HTMLButtonElement).disabled).toBe(true);
  pending[0](new Response(JSON.stringify({ id: "b1", state: "done", notified: true }), { status: 200 }));
  await waitFor(() => expect(screen.getByTestId("url").textContent).toBe("/section/mods"));
});

it("marks the tab of a hovered option's item as is-linked", async () => {
  const asked: Board = { ...board, questions: [{
    id: "q1", type: "choice", prompt: "Pick one", options: [
      { id: "a", label: "Alpha pick", item: "a.html" }, { id: "b", label: "Plain", item: null }],
    default: null, suggestion: null, blocking: false, affects: [],
  }] };
  vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response(JSON.stringify(asked), { status: 200 }))));
  renderPage();
  await screen.findByText("Pick one");
  const option = () => screen.getByText("Alpha pick").closest("button") as HTMLButtonElement;
  fireEvent.mouseEnter(option());
  expect(screen.getByRole("button", { name: "Alpha" }).className).toContain("is-linked");
  expect(screen.getByRole("button", { name: "Beta" }).className).not.toContain("is-linked");
  fireEvent.mouseLeave(option());
  expect(screen.getByRole("button", { name: "Alpha" }).className).not.toContain("is-linked");
});
