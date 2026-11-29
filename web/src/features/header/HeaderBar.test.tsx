import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HeaderBar } from "./HeaderBar";

vi.stubGlobal(
  "fetch",
  vi.fn(async () => ({ ok: true, json: async () => ({ versions: [], rows: [], total: 0 }) })),
);

afterEach(cleanup);

function LocationProbe(): JSX.Element {
  const { pathname } = useLocation();
  return <code>{pathname}</code>;
}

function renderHeader(initialEntry: string): void {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <HeaderBar />
        <Routes>
          <Route path="*" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("HeaderBar", () => {
  it("navigates to /section/chat on chat click", () => {
    renderHeader("/section/mods");
    fireEvent.click(screen.getByRole("button", { name: "chat" }));
    expect(screen.getByText("/section/chat")).toBeTruthy();
  });

  it("marks mods and boards selected on a board route", () => {
    renderHeader("/board/CityBuilder/roadmap");
    const mods = screen.getByRole("button", { name: "mods and boards" });
    expect(mods.getAttribute("aria-current")).toBe("page");
    expect(mods.className).toContain("is-selected");
    expect(screen.getByRole("button", { name: "chat" }).getAttribute("aria-current")).toBe("false");
  });
});
