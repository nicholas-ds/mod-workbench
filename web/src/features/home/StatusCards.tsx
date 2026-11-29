import type { Agent, ModRow, WorkspaceStatus } from "../../api/queries";
import { DataTable } from "../../shared/DataTable";
import { AgentChip } from "./AgentChip";

// Shown on the mod rail, not as table columns.
const RAIL_KEYS = ["activity", "activity_at", "task"];

type WorkspaceRow = { readonly workspace: string } & Readonly<Record<string, string>>;

export function StatusCards(props: {
  readonly modRows: readonly ModRow[];
  readonly agents: readonly Agent[];
}): JSX.Element {
  return (
    <section className="status">
      <h2 className="panel-title">status</h2>
      {props.modRows.map((row) => (
        <article key={row.name} className="clay status-mod">
          <h3>{row.error ? row.repo : <AgentChip modRow={row} agents={props.agents} />}</h3>
          <StatusBody row={row} />
        </article>
      ))}
    </section>
  );
}

function StatusBody(props: { readonly row: ModRow }): JSX.Element {
  if (props.row.error) return <p>{props.row.error}</p>;
  if (props.row.status.length === 0) return <p>No status files yet.</p>;
  return <StatusTable workspaces={props.row.status} />;
}

function StatusTable(props: { readonly workspaces: readonly WorkspaceStatus[] }): JSX.Element {
  const shown = props.workspaces.map((entry) => shownValues(entry));
  const merged: Readonly<Record<string, string>> = Object.assign({}, ...shown);
  const rows: readonly WorkspaceRow[] = props.workspaces.map((entry, index) => ({
    workspace: entry.workspace,
    ...shown[index],
  }));
  return (
    <DataTable columns={["workspace", ...Object.keys(merged)]} rows={rows} rowKey={(row) => row.workspace}
      renderCell={(row, column) => row[column] ?? ""} />
  );
}

function shownValues(entry: WorkspaceStatus): WorkspaceStatus["values"] {
  return Object.fromEntries(Object.entries(entry.values).filter(([key]) => !RAIL_KEYS.includes(key)));
}
