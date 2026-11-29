import { ChatEvent, NewItem, TranscriptItem } from "./types";

const CHILD_TOOL_KIND = "tool";
const IGNORED_KINDS = ["result"];

export function isJobEvent(event: ChatEvent): boolean {
  return event.kind === "job" || (event.job_tool_use_id ?? "") !== "";
}

export function jobLabel(event: ChatEvent): string {
  const running = event.job_state === "running";
  const progress = running && event.tool_name ? ` (${event.tool_name})` : "";
  const summary = event.detail ? ` - ${event.detail}` : "";
  return `${event.job_type || "job"}: ${event.text ?? ""} - ${event.job_state ?? ""}${progress}${summary}`;
}

// Events that draw nothing map to null; job events fold instead.
export function mapEvent(event: ChatEvent): NewItem | null {
  if (IGNORED_KINDS.includes(event.kind) || isJobEvent(event)) return null;
  switch (event.kind) {
    case "user": return { kind: "user", text: event.text };
    case "text": return { kind: "text", text: event.text };
    case "thinking": return { kind: "thinking" };
    case "tool": return { kind: "tool", text: event.tool_name, detail: event.detail };
    case "permission": return { kind: "permission", text: event.text, detail: event.detail };
    case "error": return { kind: "error", text: event.text };
    case "handoff": return { kind: "handoff", text: event.text };
    case "notice":
    case "cleared": return { kind: "notice", text: event.text };
    default: return null;
  }
}

export function buildItem(draft: NewItem, id: number): TranscriptItem {
  return {
    id, kind: draft.kind,
    text: draft.text ?? "", detail: draft.detail ?? "", settled: draft.settled ?? "",
    key: draft.key ?? "", toolUseId: draft.toolUseId ?? "", lines: draft.lines ?? [],
  };
}

export function mapEvents(events: readonly ChatEvent[], nextId: () => number): readonly TranscriptItem[] {
  const items: TranscriptItem[] = [];
  for (const event of events) {
    const draft = mapEvent(event);
    if (draft !== null) items.push(buildItem(draft, nextId()));
  }
  return items;
}

export function settleItem(items: readonly TranscriptItem[], requestId: string, outcome: string): readonly TranscriptItem[] {
  const index = items.findIndex((item) => item.kind === "permission" && item.detail === requestId);
  if (index === -1) return items;
  const next = items.slice();
  next[index] = { ...next[index], settled: outcome };
  return next;
}

// A cleared event empties the transcript; the server's text stays as a notice.
export function foldEvent(items: readonly TranscriptItem[], event: ChatEvent, nextId: () => number): readonly TranscriptItem[] {
  const base: readonly TranscriptItem[] = event.kind === "cleared" ? [] : items;
  if (event.kind === "permission-settled") return settleItem(base, event.detail ?? "", event.text ?? "");
  if (isJobEvent(event)) return foldJob(base, event, nextId);
  const draft = mapEvent(event);
  return draft === null ? base : [...base, buildItem(draft, nextId())];
}

function matchesJob(item: TranscriptItem, event: ChatEvent): boolean {
  return item.kind === "job"
    && (((event.job_tool_use_id ?? "") !== "" && item.toolUseId === event.job_tool_use_id)
      || ((event.job_id ?? "") !== "" && item.key === event.job_id));
}

function jobDraft(existing: TranscriptItem | null, event: ChatEvent): NewItem {
  if (event.kind === "job") {
    return {
      kind: "job", text: jobLabel(event), key: event.job_id ?? "",
      toolUseId: event.job_tool_use_id ?? "", lines: existing?.lines ?? [],
    };
  }
  const line = event.kind === CHILD_TOOL_KIND ? event.tool_name ?? "" : event.text ?? "";
  return {
    kind: "job", text: existing?.text ?? "agent", key: existing?.key ?? "",
    toolUseId: event.job_tool_use_id ?? "", lines: [...(existing?.lines ?? []), line],
  };
}

function foldJob(items: readonly TranscriptItem[], event: ChatEvent, nextId: () => number): readonly TranscriptItem[] {
  const index = items.findIndex((item) => matchesJob(item, event));
  if (index === -1) return [...items, buildItem(jobDraft(null, event), nextId())];
  const next = items.slice();
  next[index] = buildItem(jobDraft(next[index], event), next[index].id);
  return next;
}
