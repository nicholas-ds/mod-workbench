import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import type { Agent, ModRow } from "../../api/queries";
import { AgentsCard } from "./AgentsCard";

afterEach(cleanup);

const modRow = (name: string): ModRow =>
  ({ name, repo: `E:/repos/mods/${name}`, open_boards: 0, status: [], agents: 0, stalled_agents: 0 });
const agent = (cwd: string): Agent => ({
  agent_id: cwd, source: "glm", parent_id: "", cwd, state: "running", title: "", last_tool: "",
  last_file: "", progress: "", tool_calls: 0, started_ms: 0, updated_ms: 0, registered: true,
  orchestrator: "", shown_state: "running", age_seconds: 0, outcome: "", outcome_reason: "",
});

const modRows = [modRow("alpha"), modRow("beta")];
const agents = [agent("E:/repos/mods/alpha/work"), agent("E:/repos/mods/beta")];

it("with a filter the table drops agents of other mods, without it shows all", () => {
  const filtered = render(
    <AgentsCard agents={agents} modRows={modRows.filter((row) => row.name === "alpha")} filter="alpha" />);
  expect(screen.queryByText("beta (worker)")).toBeNull();
  expect(screen.getByText("work (worker)")).toBeTruthy();
  filtered.unmount();
  render(<AgentsCard agents={agents} modRows={modRows} filter={null} />);
  expect(screen.getByText("beta (worker)")).toBeTruthy();
});
