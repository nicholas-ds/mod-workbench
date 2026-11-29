import { useEffect } from "react";
import { getJson, sendJson } from "../../api/http";
import { ChatEvent, Conversation, SessionInfo } from "./types";
import { isJobEvent } from "./transcriptFold";
import { useConversation, useTranscriptStore } from "./transcriptStore";

const RECONNECT_MS = 1500;
const NOT_FOUND = 404;
const DATA_PREFIX = "data: ";
const ID_PREFIX = "id: ";

interface StreamState {
  readonly controller: AbortController;
  readonly seenJobs: Set<string>;
  lastSeq: number | undefined;
}

// One connection per open chat, kept across renders and turns.
const streams = new Map<string, StreamState>();
const subscribers = new Map<string, number>();

const chatUrl = (key: string): string => `/api/chat/${encodeURIComponent(key)}`;

const freshState = (): StreamState => ({
  controller: new AbortController(), seenJobs: new Set<string>(), lastSeq: undefined,
});

export function openConversation(key: string): void {
  const count = (subscribers.get(key) ?? 0) + 1;
  subscribers.set(key, count);
  if (count > 1) return;
  streams.set(key, freshState());
  void openStream(key);
}

function closeConversation(key: string): void {
  const count = (subscribers.get(key) ?? 1) - 1;
  if (count > 0) {
    subscribers.set(key, count);
    return;
  }
  subscribers.delete(key);
  streams.get(key)?.controller.abort();
  streams.delete(key);
}

export function forgetConversation(key: string): void {
  subscribers.delete(key);
  streams.get(key)?.controller.abort();
  streams.delete(key);
  useTranscriptStore.getState().drop(key);
}

// History restore + stream reopen, as after a resumed session or a backend flip.
export async function reloadConversation(key: string): Promise<void> {
  streams.get(key)?.controller.abort();
  useTranscriptStore.getState().drop(key);
  streams.set(key, freshState());
  await openStream(key);
}

// Order matters: last_seq is read before the history, so an event between the
// two reads is not lost; the stream then starts after that seq.
async function openStream(key: string): Promise<void> {
  const state = streams.get(key);
  if (!state) return;
  try {
    state.lastSeq = (await getJson<SessionInfo>(`${chatUrl(key)}/session`)).last_seq;
  } catch {}
  try {
    const history = await getJson<{ readonly events: readonly ChatEvent[] }>(`${chatUrl(key)}/history`);
    useTranscriptStore.getState().replaceFromHistory(key, history.events);
  } catch {}
  await syncRunning(key);
  void streamLoop(key, state);
}

async function syncRunning(key: string): Promise<void> {
  try {
    const info = await getJson<SessionInfo>(`${chatUrl(key)}/session`);
    useTranscriptStore.getState().setRunning(key, info.running, info.running_jobs ?? 0);
  } catch {}
}

async function streamLoop(key: string, state: StreamState): Promise<void> {
  while (!state.controller.signal.aborted) {
    try {
      const query = state.lastSeq === undefined ? "" : `?after=${state.lastSeq}`;
      const response = await fetch(`${chatUrl(key)}/stream${query}`, { signal: state.controller.signal });
      if (response.status === NOT_FOUND) return;
      if (response.ok) await readEvents(response, key, state);
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, RECONNECT_MS));
  }
}

async function readEvents(response: Response, key: string, state: StreamState): Promise<void> {
  const reader = response.body?.getReader();
  if (!reader) return;
  const decoder = new TextDecoder();
  let buffered = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffered += decoder.decode(value, { stream: true });
    buffered = emitParts(buffered, key, state);
  }
  emitParts(`${buffered}\n\n`, key, state);
}

function emitParts(buffered: string, key: string, state: StreamState): string {
  const parts = buffered.split("\n\n");
  const remainder = parts.pop() ?? "";
  for (const part of parts) emitPart(part, key, state);
  return remainder;
}

function emitPart(part: string, key: string, state: StreamState): void {
  for (const line of part.split("\n")) {
    if (line.startsWith(DATA_PREFIX)) handleEvent(key, JSON.parse(line.slice(DATA_PREFIX.length)) as ChatEvent);
    if (line.startsWith(ID_PREFIX)) state.lastSeq = Number(line.slice(ID_PREFIX.length));
  }
}

// The server owns the turn state; a notice or a clear also arrives between
// turns, so an event kind alone never proves that a turn started.
function handleEvent(key: string, event: ChatEvent): void {
  const store = useTranscriptStore.getState();
  if (event.kind === "permission-settled") {
    store.settle(key, event.detail ?? "", event.text ?? "");
    return;
  }
  if (event.kind === "result") store.setRunning(key, false);
  else if (!isJobEvent(event) && !(store.conversations[key]?.running ?? false)) void syncRunning(key);
  if (isJobEvent(event)) trackJobs(key, event);
  store.apply(key, event);
}

// A job event that is new or ended changes the running job count, so ask the server for it.
function trackJobs(key: string, event: ChatEvent): void {
  if (event.kind !== "job") return;
  const state = streams.get(key);
  if (!state) return;
  const jobId = event.job_id ?? "";
  const isNew = !state.seenJobs.has(jobId);
  state.seenJobs.add(jobId);
  if (isNew || event.job_state !== "running") void syncRunning(key);
}

// Submits the text. The reply output arrives on the watch stream, so the body is only drained.
export async function sendChat(key: string, text: string, shownText: string = text): Promise<void> {
  const store = useTranscriptStore.getState();
  if (store.conversations[key]?.running) return;
  store.add(key, { kind: "user", text: shownText });
  store.setRunning(key, true);
  try {
    const response = await fetch(chatUrl(key), {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }),
    });
    if (!response.ok) throw new Error(await errorDetail(response));
    await drain(response);
  } catch (error) {
    useTranscriptStore.getState().add(key, { kind: "error", text: String(error) });
  } finally {
    useTranscriptStore.getState().setRunning(key, false);
  }
}

export async function stopChat(key: string): Promise<void> {
  try {
    await sendJson("POST", `${chatUrl(key)}/stop`);
  } catch (error) {
    useTranscriptStore.getState().add(key, { kind: "error", text: String(error) });
  }
}

export async function answerPermission(key: string, requestId: string, allowed: boolean): Promise<void> {
  try {
    await sendJson("POST", `${chatUrl(key)}/permission`, { request_id: requestId, decision: allowed ? "allow" : "deny" });
    useTranscriptStore.getState().settle(key, requestId, allowed ? "allowed" : "denied");
  } catch (error) {
    useTranscriptStore.getState().add(key, { kind: "error", text: String(error) });
  }
}

async function drain(response: Response): Promise<void> {
  const reader = response.body?.getReader();
  if (!reader) return;
  for (;;) {
    const { done } = await reader.read();
    if (done) break;
  }
}

async function errorDetail(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: string };
    return body.detail ?? String(response.status);
  } catch {
    return String(response.status);
  }
}

export function useOpenConversation(key: string | null): Conversation {
  useEffect(() => {
    if (key !== null) openConversation(key);
    return () => {
      if (key !== null) closeConversation(key);
    };
  }, [key]);
  return useConversation(key);
}
