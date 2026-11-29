import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MemoryRouter, useLocation } from "react-router-dom";
import { Rail } from "./Rail";

vi.mock("../../api/queries", () => ({
  useMods: () => ({ data: { rows: [
    { name: "alpha", repo: "a", open_boards: 2, status: [], agents: 0, stalled_agents: 0 },
    { name: "beta", repo: "b-repo", open_boards: 0, status: [], agents: 0, stalled_agents: 0, error: "boom" },
  ] } }),
  useLoops: () => ({ data: [] }),
}));

afterEach(cleanup);

const Url = (): JSX.Element => { const { pathname, search } = useLocation(); return <p data-testid="url">{pathname + search}</p>; };

const renderRail = (): void => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/section/mods"]}>
        <Rail />
        <Url />
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

it("clicks a mod to set the ?mod filter and again to clear it", () => {
  renderRail();
  fireEvent.click(screen.getByText("alpha"));
  expect(screen.getByTestId("url").textContent).toBe("/section/mods?mod=alpha");
  fireEvent.click(screen.getByText("alpha"));
  expect(screen.getByTestId("url").textContent).toBe("/section/mods");
});

it("shows only the repo for an error row", () => {
  renderRail();
  expect(screen.getByText("b-repo")).toBeTruthy();
});
