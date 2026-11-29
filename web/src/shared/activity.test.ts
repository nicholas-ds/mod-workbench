import { expect, it } from "vitest";
import type { ModRow } from "../api/queries";
import { readActivity } from "./activity";

const NOW = Date.parse("2026-01-01T12:00:00Z");
const iso = (secondsAgo: number): string => new Date(NOW - secondsAgo * 1000).toISOString();
const row = (entries: readonly Record<string, unknown>[], extra: Partial<ModRow> = {}): ModRow =>
  ({ name: "m", repo: "r", open_boards: 0, agents: 0, stalled_agents: 0, ...extra, status: entries.map((values) => ({ workspace: "w", values })) }) as ModRow;

it("idle row with no live entries", () => {
  const activity = readActivity(row([]), NOW);
  expect(activity).toEqual({ state: "idle", working: false, task: null, tooltip: "idle", fine: "" });
});

it("needs-you wins over working and keeps the first task", () => {
  const activity = readActivity(row([
    { activity: "working", task: "fix bug", activity_at: iso(60), tool_calls: 3, last_file: "a.py", last_tool: "Edit", last_tool_at: iso(30) },
    { activity: "needs-you", activity_at: iso(60) },
  ]), NOW);
  expect(activity.state).toBe("needs-you");
  expect(activity.task).toBe("fix bug");
  expect(activity.tooltip).toBe("waiting on you");
  expect(activity.fine).toBe("");
});

it("activity older than 30 minutes is idle", () => {
  const activity = readActivity(row([{ activity: "working", activity_at: iso(31 * 60) }]), NOW);
  expect(activity.state).toBe("idle");
});

it("working without tool calls for 5 minutes is stuck", () => {
  const activity = readActivity(row([{ activity: "working", activity_at: iso(10 * 60), last_tool_at: iso(6 * 60) }]), NOW);
  expect(activity.state).toBe("stuck");
  expect(activity.fine).toBe("quiet\u00A06\u00A0min");
  expect(activity.tooltip).toBe("stuck? no tool call for 6 min");
});
