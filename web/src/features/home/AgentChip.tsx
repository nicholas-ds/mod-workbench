import type { CSSProperties } from "react";
import type { Agent, ModRow, WorkspaceStatus } from "../../api/queries";

// An activity older than this while a task is open counts as stalled.
const STALE_LIMIT_MS = 2 * 60 * 60 * 1000;
const SECOND_MS = 1000, MINUTE_MS = 60 * SECOND_MS, HOUR_MS = 60 * MINUTE_MS, DAY_MS = 24 * HOUR_MS;
const LOST = "lost";
const SOURCE_STATES: Readonly<Record<string, string>> = { claude: "claude", opencode: "glm" };
// Chip look from tokens only; min-width:0 lets it shrink in narrow rows, nowrap keeps name and
// age on one line, and the name span resets the .rail span card look that leaks into the chip.
const CHIP_STYLE: CSSProperties = {
  display: "inline-flex", alignItems: "baseline", gap: "var(--space-sm)", minWidth: 0, flexWrap: "nowrap",
  whiteSpace: "nowrap", maxWidth: "100%", padding: "var(--space-xs) var(--space-md)", color: "var(--color-ink)",
  font: "800 var(--font-size-hint)/1.2 var(--font-body)", fontStyle: "normal",
  background: "var(--clay-grain),var(--clay-lit),var(--clay-color)",
  borderRadius: "12px 16px 14px 18px / 16px 14px 18px 12px",
};
const AGE_STYLE: CSSProperties = { font: "500 var(--font-size-hint) var(--font-mono)", fontStyle: "normal" };
const NAME_STYLE: CSSProperties = {
  display: "inline-block", minWidth: 0, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis",
  font: "inherit", padding: 0, background: "none", boxShadow: "none", borderRadius: 0,
};

export function covers(repo: string, cwd: string): boolean {
  const base = normalize(repo);
  if (base === "") return false;
  const folder = normalize(cwd);
  return folder === base || folder.startsWith(`${base}/`);
}

export function AgentChip(props: { readonly modRow: ModRow; readonly agents: readonly Agent[] }): JSX.Element {
  const now = Date.now();
  const state = chipState(props.modRow, props.agents, now);
  const age = ageText(newestActivity(props.modRow), now);
  const style = { ...CHIP_STYLE, "--clay-color": `var(--chip-${state})` } as CSSProperties & Record<"--clay-color", string>;
  return (
    <span className="agent-chip" style={style} title={tooltip(state, props.modRow, props.agents, age)}>
      <span style={NAME_STYLE} title={props.modRow.name}>{props.modRow.name}</span>
      {age ? <em style={AGE_STYLE}>{age}</em> : null}
    </span>
  );
}

// Waits-author first, then lost, then running, then file age.
function chipState(modRow: ModRow, agents: readonly Agent[], now: number): string {
  const own = agents.filter((agent) => covers(modRow.repo, agent.cwd));
  const statuses = modRow.status.map((entry) => entry.values);
  if (own.some((agent) => agent.shown_state === "needs-you")
      || statuses.some((values) => values.activity === "needs-you" && fresh(values, now))) {
    return "waits-author";
  }
  // A lost agent outranks a running one, so the loss stays visible.
  if (own.some((agent) => isLost(agent))) return LOST;
  for (const agent of own) {
    const sourceState = SOURCE_STATES[agent.source];
    if (agent.shown_state === "running" && sourceState) return sourceState;
  }
  const newest = newestActivity(modRow);
  if (newest === null) return "stale";
  const taskOpen = statuses.some((values) => Boolean(values.task));
  if (taskOpen && now - newest > STALE_LIMIT_MS) return "stalled";
  if (!taskOpen && now - newest <= STALE_LIMIT_MS) return "idle";
  return "stale";
}

// Lost agents get one "<title>: <outcome> - <reason>" line each.
function tooltip(state: string, modRow: ModRow, agents: readonly Agent[], age: string): string {
  if (state !== LOST) return age ? `${state} · last activity ${age} ago` : state;
  return agents
    .filter((agent) => covers(modRow.repo, agent.cwd) && isLost(agent))
    .map((agent) => `${agent.title}: ${agent.outcome} - ${agent.outcome_reason}`)
    .join("\n");
}

function isLost(agent: Agent): boolean {
  return Boolean(agent.outcome) && agent.outcome !== "ok";
}

function fresh(values: WorkspaceStatus["values"], now: number): boolean {
  const at = Date.parse(String(values.activity_at ?? ""));
  return !Number.isNaN(at) && now - at <= STALE_LIMIT_MS;
}

function newestActivity(modRow: ModRow): number | null {
  const times = modRow.status.map((entry) => Date.parse(String(entry.values.activity_at ?? ""))).filter((at) => !Number.isNaN(at));
  return times.length > 0 ? Math.max(...times) : null;
}

function ageText(newest: number | null, now: number): string {
  if (newest === null) return "";
  const gap = Math.max(0, now - newest);
  if (gap < MINUTE_MS) return `${Math.floor(gap / SECOND_MS)}s`;
  if (gap < HOUR_MS) return `${Math.floor(gap / MINUTE_MS)}m`;
  if (gap < DAY_MS) return `${Math.floor(gap / HOUR_MS)}h`;
  return `${Math.floor(gap / DAY_MS)}d`;
}

function normalize(path: string): string {
  return path.replaceAll("\\", "/").replace(/\/+$/, "").toLowerCase();
}
