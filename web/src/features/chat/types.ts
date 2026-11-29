export type ItemKind = "user" | "text" | "thinking" | "tool" | "permission" | "error" | "handoff" | "notice" | "job";

export interface TranscriptItem {
  readonly id: number;
  readonly kind: ItemKind;
  readonly text: string;
  readonly detail: string;
  readonly settled: string;
  readonly key: string;
  readonly toolUseId: string;
  readonly lines: readonly string[];
}

export type NewItem = Pick<TranscriptItem, "kind"> & Partial<Omit<TranscriptItem, "id" | "kind">>;

export interface ChatEvent {
  readonly kind: string;
  readonly text?: string;
  readonly detail?: string;
  readonly tool_name?: string;
  readonly job_id?: string;
  readonly job_tool_use_id?: string;
  readonly job_state?: string;
  readonly job_type?: string;
}

export interface Conversation {
  readonly items: readonly TranscriptItem[];
  readonly running: boolean;
  readonly jobsRunning: number;
}

export interface SessionInfo {
  readonly session_id: string;
  readonly folder: string;
  readonly running: boolean;
  readonly context_percent: number | null;
  readonly backend: string;
  readonly last_seq: number;
  readonly running_jobs: number;
  readonly busy: boolean;
}

export interface Orchestrator { readonly name: string; readonly backend: string }
export interface BackendTraits { readonly key: string; readonly label: string }
export interface ChatThread { readonly name: string; readonly thread_id: string; readonly label: string; readonly mark: string }
export interface SlashCommand { readonly name: string; readonly description: string }
export interface SavedSession { readonly session_id: string; readonly title: string; readonly last_modified_ms: number }
export interface Pane { readonly name: string; readonly mod: string | null; readonly active_at: string }
export interface PaneMessage { readonly id: string; readonly text: string; readonly reply: string | null }
export type TranscriptLayout = "flat" | "exchange";
export interface DockTarget { readonly kind: "sdk" | "pane"; readonly name: string }
