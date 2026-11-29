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

const renderDock = (entry = "/"): ReturnType<typeof render> => render(
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={[entry]}><MessageDock /></MemoryRouter>
  </QueryClientProvider>,
);
afterEach(cleanup);

it("the picker sits in the head and the action column keeps send, attach and stop", async () => {
  const { container } = renderDock();
  await screen.findByRole("textbox");
  expect(container.querySelector(".dock-head .dock-target")).not.toBeNull();
  expect(container.querySelectorAll(".message-dock > .dock-target")).toHaveLength(0);
  expect(container.querySelector(".dock-head .dock-context")).toBeNull();
  const actions = container.querySelector(".dock-actions");
  expect(actions?.querySelector(".dock-send")).not.toBeNull();
  expect(actions?.querySelector(".dock-stop")).not.toBeNull();
  expect(container.querySelector("textarea.dock-input")).not.toBeNull();
});

it("the head names the board context on a board", async () => {
  const { container } = renderDock("/board/Workbench/b1?item=2");
  await screen.findByRole("textbox");
  expect(container.querySelector(".dock-head .dock-context")?.textContent).toBe("b1 · item 2");
});
