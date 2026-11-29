import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Agent, ModRow } from "../../api/queries";
import { runningAgentsFor } from "./runningAgents";
import { TranscriptItem, TranscriptLayout } from "./types";
import { TranscriptView } from "./TranscriptView";

afterEach(cleanup);

const item = (id: number, kind: TranscriptItem["kind"], text: string): TranscriptItem =>
  ({ id, kind, text, detail: "", settled: "", key: "", toolUseId: "", lines: [] });

const client = new QueryClient();
const ui = (items: readonly TranscriptItem[], layout: TranscriptLayout, working = false) => (
  <QueryClientProvider client={client}>
    <TranscriptView chatKey="orch~1" items={items} layout={layout} working={working} agentsFor={null} />
  </QueryClientProvider>);

it("renders items with the exchange classes", () => {
  const { container } = render(ui([item(1, "user", "hello"), item(2, "text", "hi"), item(3, "notice", "note")], "exchange"));
  expect(container.querySelectorAll(".dock-exchange")).toHaveLength(1);
  expect(container.querySelector(".dock-message .item-markdown")?.textContent).toBe("hello");
  expect(container.querySelector(".dock-reply")?.textContent).toBe("hi");
  expect(container.querySelector(".dock-notice")?.textContent).toBe("note");
  const pill = render(ui([item(4, "text", "late")], "exchange", true));
  expect(pill.container.querySelector(".working-pill.working-in-thread .working-dots")).toBeTruthy();
});

it("keeps the other row DOM nodes when one item updates", () => {
  const shown = render(ui([item(1, "text", "first"), item(2, "text", "second")], "flat"));
  const untouched = shown.container.querySelectorAll(".chat-message")[1];
  shown.rerender(ui([item(1, "text", "first"), item(2, "text", "changed")], "flat"));
  expect(shown.container.querySelectorAll(".chat-message")[1]).toBe(untouched);
  expect(shown.container.textContent).toContain("changed");
});

const row = (surface: string): ModRow =>
  ({ name: "orch", repo: "orch", open_boards: 0, agents: 0, stalled_agents: 0,
     status: surface === "" ? [] : [{ workspace: "w", values: { wmux_surface: surface } }] });

const agent = (overrides: Partial<Agent>): Agent => ({
  agent_id: "a1", source: "glm", parent_id: "", cwd: "", state: "running", title: "T", last_tool: "", last_file: "",
  progress: "", tool_calls: 2, started_ms: 0, updated_ms: 0, registered: true, orchestrator: "pane-1",
  shown_state: "running", age_seconds: 0, outcome: "", outcome_reason: "", ...overrides,
});

it("returns the running workers of the thread's orchestrator", () => {
  const agents = [agent({}), agent({ shown_state: "done" }), agent({ source: "claude" }),
    agent({ registered: false }), agent({ orchestrator: "pane-9" })];
  expect(runningAgentsFor(agents, [row("pane-1")], "orch~1")).toEqual([agents[0]]);
  expect(runningAgentsFor(agents, [row("pane-1")], "orch")).toEqual([agents[0]]);
  expect(runningAgentsFor(agents, [row("pane-1")], null)).toEqual([]);
});

it("returns nothing without a registered surface", () => {
  expect(runningAgentsFor([agent({})], [row("")], "orch~1")).toEqual([]);
  expect(runningAgentsFor([agent({})], [], "orch~1")).toEqual([]);
  expect(runningAgentsFor([agent({})], [row("pane-1")], "nomatch~1")).toEqual([]);
});
