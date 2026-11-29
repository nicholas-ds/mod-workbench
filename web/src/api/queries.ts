import { useQuery, UseQueryResult } from "@tanstack/react-query";
import { boardUrl, getJson, modUrl } from "./http";
import { queryKeys } from "./keys";

export interface WorkspaceStatus {
  readonly workspace: string;
  readonly values: Readonly<Record<string, string | number | boolean>>;
}

export interface ModRow {
  readonly name: string;
  readonly repo: string;
  readonly open_boards: number;
  readonly status: readonly WorkspaceStatus[];
  readonly agents: number;
  readonly stalled_agents: number;
  readonly error?: string;
}

export interface ModsBody {
  readonly rows: readonly ModRow[];
}

export interface Agent {
  readonly agent_id: string;
  readonly source: string;
  readonly parent_id: string;
  readonly cwd: string;
  readonly state: string;
  readonly title: string;
  readonly last_tool: string;
  readonly last_file: string;
  readonly progress: string;
  readonly tool_calls: number;
  readonly started_ms: number;
  readonly updated_ms: number;
  readonly registered: boolean;
  readonly orchestrator: string;
  readonly shown_state: string;
  readonly age_seconds: number;
  readonly outcome: string;
  readonly outcome_reason: string;
}

export interface BoardRow {
  readonly id: string;
  readonly title: string;
  readonly raised_by: string;
  readonly created: string;
  readonly tags: readonly string[];
  readonly blocking: boolean;
  readonly error?: string;
  readonly path?: string;
}

export interface BoardsBody {
  readonly table: { readonly columns: readonly string[]; readonly rows: readonly BoardRow[] };
}

export interface BoardItem {
  readonly file: string;
  readonly caption: string;
  readonly group: string | null;
  readonly url: string;
  readonly kind: string;
}

export interface QuestionOption {
  readonly id: string;
  readonly label: string;
  readonly item: string | null;
}

export interface Question {
  readonly id: string;
  readonly type: "choice" | "yes" | "text";
  readonly prompt: string;
  readonly options: readonly QuestionOption[];
  readonly default: string | null;
  readonly suggestion: string | null;
  readonly blocking: boolean;
  readonly affects: readonly string[];
}

export interface ResolvedQuestion {
  readonly id: string;
  readonly prompt: string;
  readonly note: string;
  readonly date: string;
}

export interface Board {
  readonly id: string;
  readonly title: string;
  readonly raised_by: string;
  readonly created: string;
  readonly tags: readonly string[];
  readonly state: string;
  readonly permanent: boolean;
  readonly stale: string | null;
  readonly body: string;
  readonly items: readonly BoardItem[];
  readonly questions: readonly Question[];
  readonly resolved: readonly ResolvedQuestion[];
  readonly answers: readonly Readonly<Record<string, unknown>>[];
}

export interface Loop {
  readonly notice_id: string;
  readonly board: string;
  readonly owner: string;
  readonly stage: string;
  readonly reason: string;
  readonly since: string;
  readonly last_action: string;
  readonly summary: string;
  readonly can_retry: boolean;
}

export interface OverviewItem {
  readonly text: string;
  readonly done: boolean;
  readonly waits_for_author: boolean;
}

export interface OverviewRepo {
  readonly mod: string;
  readonly updated: string;
  readonly items: readonly OverviewItem[];
  readonly open_count: number;
  readonly warning: string | null;
}

export interface Overview {
  readonly repos: readonly OverviewRepo[];
  readonly warnings: readonly string[];
}

export interface HandoffRow {
  readonly kind: string;
  readonly target: string;
  readonly label: string;
  readonly items: readonly string[];
}

export interface Handoff {
  readonly rows: readonly HandoffRow[];
  readonly total: number;
}

const AGENTS_POLL_MS = 3000;

export const useMods = (): UseQueryResult<ModsBody> =>
  useQuery({ queryKey: queryKeys.mods(), queryFn: () => getJson<ModsBody>("/api/mods") });

export const useAgents = (): UseQueryResult<readonly Agent[]> =>
  useQuery({
    queryKey: queryKeys.agents(),
    queryFn: async () => (await getJson<{ agents: Agent[] }>("/api/agents")).agents,
    refetchInterval: AGENTS_POLL_MS,
  });

export const useBoards = (mod: string, state: string): UseQueryResult<BoardsBody> =>
  useQuery({
    queryKey: queryKeys.boards(mod, state),
    queryFn: () => getJson<BoardsBody>(`${modUrl(mod)}/boards?state=${encodeURIComponent(state)}`),
  });

export const useBoard = (mod: string, id: string): UseQueryResult<Board> =>
  useQuery({ queryKey: queryKeys.board(mod, id), queryFn: () => getJson<Board>(boardUrl(mod, id)) });

export const useLoops = (mod: string): UseQueryResult<readonly Loop[]> =>
  useQuery({
    queryKey: queryKeys.loops(mod),
    queryFn: async () => (await getJson<{ loops: Loop[] }>(`${modUrl(mod)}/loops`)).loops,
  });

export const useOverview = (): UseQueryResult<Overview> =>
  useQuery({ queryKey: queryKeys.overview(), queryFn: () => getJson<Overview>("/api/overview") });

export const useHandoff = (): UseQueryResult<Handoff> =>
  useQuery({ queryKey: queryKeys.handoff(), queryFn: () => getJson<Handoff>("/api/handoff") });
