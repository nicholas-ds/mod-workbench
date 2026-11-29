import type { ModRow, WorkspaceStatus } from "../api/queries";

export type ActivityState = "idle" | "needs-you" | "stuck" | "worker" | "working";
export type Activity = ReturnType<typeof readActivity>;

type Values = WorkspaceStatus["values"];

const STALE_MS = 30 * 60 * 1000;
const STUCK_MS = 5 * 60 * 1000;
const MIN_MS = 60 * 1000;
const COUNTING = ["working", "worker", "needs-you"];
const ORDER: readonly ActivityState[] = ["needs-you", "stuck", "worker", "working"];
const TOOLTIP: Partial<Record<ActivityState, string>> = { "needs-you": "waiting on you", worker: "waiting on a worker", working: "working" };
const text = (value: string | number | boolean | undefined): string => (typeof value === "string" ? value : "");
const dateAt = (value: string | number | boolean | undefined): number => Date.parse(text(value));
const join = (parts: readonly (string | null)[]): string => parts.filter((part): part is string => Boolean(part)).map((part) => part.replaceAll(" ", "\u00A0")).join(" · ");

export function readActivity(row: ModRow, now: number = Date.now()) {
  const entries = (row.status ?? []).map((entry): Values => entry.values ?? {})
    .filter((values) => counts(values, now)).map((values) => ({ values, state: entryState(values, now) }));
  const state = entries.length === 0 ? "idle" : ORDER.find((s) => entries.some((e) => e.state === s)) ?? "working";
  const values = entries.find((entry) => entry.state === state)?.values ?? {};
  return {
    state,
    working: entries.length > 0,
    task: entries.map((entry) => text(entry.values.task)).find((task) => task !== "") ?? null,
    tooltip: entries.length === 0 ? "idle"
      : (state === "stuck" ? `stuck? no tool call for ${quietMinutes(values, now)} min` : TOOLTIP[state] ?? "idle") + lastToolLine(values, now),
    fine: state === "idle"
      ? (row.agents ?? 0) === 0 && (row.stalled_agents ?? 0) === 0 ? "" : agentLine(row)
      : join([fileLine(values), agentLine(row), callsLine(values), state === "stuck" ? `quiet ${quietMinutes(values, now)} min` : null]),
  };
}

function counts(values: Values, now: number): boolean {
  if (!COUNTING.includes(text(values.activity))) return false;
  const since = dateAt(values.activity_at);
  return Number.isNaN(since) || now - since < STALE_MS;
}

function entryState(values: Values, now: number): ActivityState {
  if (values.activity === "needs-you") return "needs-you";
  if (values.activity === "worker") return "worker";
  const since = dateAt(values.last_tool_at ?? values.activity_at);
  return !Number.isNaN(since) && now - since > STUCK_MS ? "stuck" : "working";
}

function agentLine(row: ModRow): string {
  const agents = row.agents ?? 0;
  const stalled = row.stalled_agents ?? 0;
  return join([agents > 0 ? `${agents} agent${agents === 1 ? "" : "s"}` : null, stalled > 0 ? `${stalled} stalled` : null]);
}

const fileLine = (values: Values): string | null => text(values.last_file) || null;

function callsLine(values: Values): string | null {
  const calls = values.tool_calls;
  return typeof calls === "number" && calls > 0 ? `${calls} tool call${calls === 1 ? "" : "s"}` : null;
}

function quietMinutes(values: Values, now: number): number {
  const since = dateAt(values.last_tool_at ?? values.activity_at);
  return Number.isNaN(since) ? 0 : Math.floor((now - since) / MIN_MS);
}

function lastToolLine(values: Values, now: number): string {
  const tool = text(values.last_tool);
  const since = dateAt(values.last_tool_at);
  if (!tool || Number.isNaN(since)) return "";
  const gap = now - since;
  return `. last tool: ${tool}, ${gap < MIN_MS ? `${Math.floor(gap / 1000)} s` : `${Math.floor(gap / MIN_MS)} min`} ago`;
}
