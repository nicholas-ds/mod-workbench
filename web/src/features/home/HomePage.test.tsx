import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { HomePage } from "./HomePage";

vi.mock("simplebar-react", () => ({
  default: (props: { children?: ReactNode }) => <div>{props.children}</div>,
}));

afterEach(cleanup);

const reply = (body: unknown): Response => ({ ok: true, json: () => Promise.resolve(body) } as Response);
const mod = (name: string) =>
  ({ name, repo: `E:/repos/mods/${name}`, open_boards: 1, status: [], agents: 0, stalled_agents: 0 });
const board = (id: string, title: string) =>
  ({ id, title, raised_by: "op", created: "t", tags: [], blocking: false });

vi.stubGlobal("fetch", vi.fn((url: string) => {
  if (url === "/api/mods") return Promise.resolve(reply({ rows: [mod("alpha"), mod("beta")] }));
  if (url === "/api/agents") return Promise.resolve(reply({ agents: [] }));
  if (url === "/api/mods/alpha/boards?state=open") {
    return Promise.resolve(reply({ table: { columns: [], rows: [board("a1", "Fix washers")] } }));
  }
  return Promise.resolve(reply({ table: { columns: [], rows: [board("b1", "Ship hull")] } }));
}));

function mount(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/section/mods" element={<HomePage />} />
          <Route path="/board/:mod/:id" element={<p>board-page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

it("renders rows and status cards of two mods", async () => {
  const view = mount("/section/mods");
  expect(await screen.findByText("Fix washers")).toBeTruthy();
  expect(screen.getByText("Ship hull")).toBeTruthy();
  expect(view.container.querySelectorAll(".status-mod").length).toBe(2);
});

it("filters boards and cards to ?mod=", async () => {
  const view = mount("/section/mods?mod=alpha");
  expect(await screen.findByText("Fix washers")).toBeTruthy();
  expect(screen.queryByText("Ship hull")).toBeNull();
  expect(view.container.querySelectorAll(".status-mod").length).toBe(1);
});

it("navigates to the board route on row click", async () => {
  mount("/section/mods");
  fireEvent.click((await screen.findByText("Fix washers")).closest("tr") as HTMLElement);
  expect(screen.getByText("board-page")).toBeTruthy();
});
