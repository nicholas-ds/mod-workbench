import type { Agent, ModRow } from "../../api/queries";
import { DataTable } from "../../shared/DataTable";
import { AgentChip, covers } from "./AgentChip";

const COLUMNS = ["agent", "state", "doing", "tool calls", "age"] as const;

type AgentEntry = { readonly agent: Agent; readonly depth: number };

export function AgentsCard(props: {
  readonly agents: readonly Agent[];
  readonly modRows: readonly ModRow[];
  readonly filter: string | null;
}): JSX.Element {
  const chips = props.modRows
    .filter((row) => !row.error && props.agents.some((agent) => covers(row.repo, agent.cwd)))
    .map((row) => <AgentChip key={row.name} modRow={row} agents={props.agents} />);
  const listed = props.filter === null ? props.agents : props.agents.filter((agent) =>
    props.modRows.some((row) => !row.error && covers(row.repo, agent.cwd)));
  return (
    <article className="clay agents-card">
      <h2 className="panel-title">agents</h2>
      {chips.length > 0 ? <div className="row">{chips}</div> : null}
      {listed.length === 0 ? <p>No agents are running.</p> : (
        <DataTable columns={COLUMNS} rows={ordered(listed)} rowKey={(entry) => entry.agent.agent_id}
          renderCell={(entry, column) => String(rowOf(entry)[column] ?? "")} />
      )}
    </article>
  );
}

function ordered(agents: readonly Agent[]): readonly AgentEntry[] {
  const parentOf = (agent: Agent) => agent.parent_id || agent.orchestrator;
  const known = new Set(agents.map((agent) => agent.agent_id));
  return agents
    .filter((agent) => !known.has(parentOf(agent)))
    .flatMap((root) => [
      { agent: root, depth: 0 },
      ...agents.filter((agent) => parentOf(agent) === root.agent_id).map((agent) => ({ agent, depth: 1 })),
    ]);
}

function rowOf(entry: AgentEntry): Readonly<Record<string, string | number>> {
  return {
    agent: (entry.depth ? "↳ " : "") + name(entry.agent),
    state: entry.agent.shown_state,
    doing: entry.agent.progress ? `${entry.agent.last_tool} · ${entry.agent.progress}` : entry.agent.last_tool,
    "tool calls": entry.agent.tool_calls,
    age: age(entry.agent.age_seconds),
  };
}

function name(agent: Agent): string {
  if (agent.title) return agent.title;
  const folder = agent.cwd.split(/[\\/]/).filter(Boolean).pop() ?? "";
  const place = folder === "mods" || folder === "" ? "Main" : folder;
  return `${place} (${role(agent)})`;
}

function role(agent: Agent): string {
  if (agent.source !== "claude") return agent.registered ? "worker" : "worker, unregistered";
  return agent.parent_id ? "subagent" : "orchestrator";
}

function age(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min`;
  return `${Math.floor(seconds / 3600)} h`;
}
