import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { OverviewPage } from "./OverviewPage";

const body = {
  warnings: ["stale tracking"],
  repos: [{
    mod: "workbench", updated: "", warning: null, open_count: 1,
    items: [
      { text: "fix the rail. waits: author", done: false, waits_for_author: true },
      { text: "old task", done: true, waits_for_author: false },
    ],
  }, { mod: "empty", updated: "", warning: null, open_count: 0, items: [] }],
};

it("renders repos and items from a mocked fetch", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => body })));
  render(
    <QueryClientProvider client={new QueryClient()}>
      <OverviewPage />
    </QueryClientProvider>,
  );
  expect(await screen.findByText("workbench")).toBeTruthy();
  expect(screen.getByText("empty")).toBeTruthy();
  expect(screen.getByText("nothing open")).toBeTruthy();
  expect(screen.getByText(/fix the rail/)).toBeTruthy();
  expect(screen.getByText("you")).toBeTruthy();
  expect(screen.queryByText("old task")).toBeNull();
  vi.unstubAllGlobals();
});
