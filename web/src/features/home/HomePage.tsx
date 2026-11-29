import { useQueries } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { getJson, modUrl } from "../../api/http";
import { queryKeys } from "../../api/keys";
import { useAgents, useMods, type BoardsBody } from "../../api/queries";
import { useNoticeStore } from "../../app/notice";
import { DataTable } from "../../shared/DataTable";
import { AgentsCard } from "./AgentsCard";
import { StatusCards } from "./StatusCards";

type BoardRecord = { readonly mod: string } & Readonly<Record<string, unknown>>;

const boardsQuery = (mod: string) => ({
  queryKey: queryKeys.boards(mod, "open"),
  queryFn: () => getJson<BoardsBody>(`${modUrl(mod)}/boards?state=open`),
});

export function HomePage(): JSX.Element {
  const [params] = useSearchParams();
  const mod = params.get("mod");
  const navigate = useNavigate();
  const showNotice = useNoticeStore((store) => store.showNotice);
  const mods = useMods();
  const agents = useAgents();
  const modRows = mods.data?.rows ?? [];
  const filtered = mod ? modRows.filter((row) => row.name === mod) : modRows;
  const healthy = filtered.filter((row) => !row.error);
  const boardQueries = useQueries({ queries: healthy.map((row) => boardsQuery(row.name)) });
  const boardRows: readonly BoardRecord[] = healthy.flatMap((row, index) =>
    (boardQueries[index]?.data?.table.rows ?? []).map((entry) => ({ mod: row.name, ...entry })));
  const merged: Readonly<Record<string, unknown>> = Object.assign({}, ...boardRows);
  const openRow = (row: BoardRecord): void => {
    if (row.error) { showNotice(`${String(row.path)}: ${String(row.error)}`); return; }
    if (!row.id) return;
    navigate(`/board/${row.mod}/${String(row.id)}`);
  };
  return (
    <>
      <section className="clay boards">
        <h2 className="panel-title">open boards</h2>
        <DataTable
          columns={["mod", ...Object.keys(merged).filter((key) => key !== "mod")]}
          rows={boardRows}
          rowKey={(row) => `${row.mod}/${String(row.id)}`}
          renderCell={(row, column) => cellText(row[column])}
          onRowClick={openRow}
        />
      </section>
      <AgentsCard agents={agents.data ?? []} modRows={filtered} filter={mod} />
      <StatusCards modRows={filtered} agents={agents.data ?? []} />
    </>
  );
}

function cellText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) return value.map(cellText).join(", ");
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}
