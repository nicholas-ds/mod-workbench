import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { MessageDock } from "./MessageDock";

vi.mock("../../api/http", () => ({
  getJson: vi.fn().mockResolvedValue({ panes: [] }),
  sendJson: vi.fn(), modUrl: (mod: string) => `/api/mods/${mod}`, boardUrl: vi.fn(),
}));

vi.mock("../chat/chatStream", () => ({
  useOpenConversation: () => ({ items: [], running: false, jobsRunning: 0 }),
  sendChat: vi.fn(), stopChat: vi.fn(), answerPermission: vi.fn(),
}));

vi.mock("../chat/chatQueries", () => ({
  useOrchestrators: () => ({ data: [{ name: "orch", backend: "sdk" }] }),
  useSessionInfo: () => ({ data: null }),
  useResumeSession: () => ({ mutate: vi.fn() }),
  useSavedSessions: () => ({ data: [] }),
  useSlashCommands: () => ({ data: [] }),
  uploadChatFile: vi.fn(),
}));

vi.mock("../../api/queries", () => ({
  useAgents: () => ({ data: [] }), useMods: () => ({ data: { rows: [] } }),
}));

const renderDock = (): ReturnType<typeof render> => render(
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={["/"]}><MessageDock /></MemoryRouter>
  </QueryClientProvider>,
);
afterEach(cleanup);

it("the dock keeps the old layout", async () => {
  const { container } = renderDock();
  await screen.findByRole("textbox");
  expect(container.querySelectorAll(".dock-head .dock-target")).toHaveLength(0);
  const target = container.querySelector(".message-dock > .dock-target");
  expect(target).not.toBeNull();
  expect(target?.nextElementSibling?.className).toContain("dock-grip");
  const actions = container.querySelector(".dock-actions");
  expect(actions?.querySelector(".dock-send")).not.toBeNull();
  expect(actions?.querySelector(".dock-stop")).not.toBeNull();
  expect(container.querySelector("textarea.dock-input")).not.toBeNull();
  const chips = [...(container.querySelector(".dock-chips")?.children ?? [])];
  expect(chips.some((chip) => (chip.textContent ?? "").startsWith("view:"))).toBe(true);
});
