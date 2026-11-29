import { useMemo } from "react";
import { Agent, ModRow, useAgents, useMods } from "../../api/queries";

const RUNNING_STATE = "running", CHAT_SOURCE = "claude", SURFACE_KEY = "wmux_surface", THREAD_SEPARATOR = "~";

// Pane ids per mod row: each status file may register its orchestrator pane (wmux_surface).
function surfacesByMod(rows: readonly ModRow[]): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  for (const row of rows) {
    if (row.error) continue;
    const surfaces = new Set(row.status.map((entry) => entry.values[SURFACE_KEY])
      .filter((surface): surface is string => typeof surface === "string" && surface !== ""));
    if (surfaces.size > 0) map.set(row.name, surfaces);
  }
  return map;
}

// A chat thread name is "<orchestrator>~<id>"; dock pane threads pass the bare mod name.
function orchestratorOf(threadName: string): string {
  const at = threadName.lastIndexOf(THREAD_SEPARATOR);
  return at === -1 ? threadName : threadName.slice(0, at);
}

export function runningAgentsFor(agents: readonly Agent[], rows: readonly ModRow[], threadName: string | null): readonly Agent[] {
  if (!threadName) return [];
  const surfaces = surfacesByMod(rows).get(orchestratorOf(threadName));
  if (surfaces === undefined) return [];
  return agents.filter((agent) => agent.shown_state === RUNNING_STATE
    && agent.source !== CHAT_SOURCE && agent.registered && surfaces.has(agent.orchestrator));
}

export function useRunningAgents(threadName: string | null): readonly Agent[] {
  const agents = useAgents(), mods = useMods();
  return useMemo(() => runningAgentsFor(agents.data ?? [], mods.data?.rows ?? [], threadName), [agents.data, mods.data, threadName]);
}
