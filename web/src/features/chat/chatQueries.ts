import { useEffect } from "react";
import { UseMutationResult, UseQueryResult, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { HttpError, getJson, sendJson } from "../../api/http";
import { queryKeys } from "../../api/keys";
import { forgetConversation, reloadConversation } from "./chatStream";
import { useTranscriptStore } from "./transcriptStore";
import { BackendTraits, ChatThread, Orchestrator, SavedSession, SessionInfo, SlashCommand } from "./types";

const COMMANDS_STALE_MS = 60_000;

const chatUrl = (path: string, name: string): string => `/api/chat/${encodeURIComponent(name)}${path}`;
const bodyList = <T,>(url: string, field: string): Promise<readonly T[]> =>
  getJson<Partial<Record<string, readonly T[]>>>(url).then((body) => body[field] ?? []);

export const useOrchestrators = (): UseQueryResult<readonly Orchestrator[]> =>
  useQuery({ queryKey: queryKeys.chatOrchestrators(), queryFn: () => bodyList<Orchestrator>("/api/chat", "orchestrators") });
export const useBackends = (): UseQueryResult<readonly BackendTraits[]> =>
  useQuery({ queryKey: queryKeys.chatBackends(), queryFn: () => bodyList<BackendTraits>("/api/chat/backends", "backends") });
export const useChatThreads = (orchestrator: string | null): UseQueryResult<readonly ChatThread[]> =>
  useQuery({
    queryKey: queryKeys.chatThreads(orchestrator ?? ""),
    queryFn: () => bodyList<ChatThread>(chatUrl("/threads", orchestrator ?? ""), "threads"),
    enabled: orchestrator !== null,
  });
export const useSlashCommands = (key: string | null, enabled: boolean): UseQueryResult<readonly SlashCommand[]> =>
  useQuery({
    queryKey: queryKeys.chatCommands(key ?? ""),
    queryFn: () => bodyList<SlashCommand>(chatUrl("/commands", key ?? ""), "commands"),
    enabled: enabled && key !== null,
    staleTime: COMMANDS_STALE_MS,
  });
export const useSavedSessions = (key: string | null, enabled: boolean): UseQueryResult<readonly SavedSession[]> =>
  useQuery({
    queryKey: queryKeys.chatSessions(key ?? ""),
    queryFn: () => bodyList<SavedSession>(chatUrl("/sessions", key ?? ""), "sessions"),
    enabled: enabled && key !== null,
    staleTime: 0,
  });

export function useSessionInfo(key: string | null): UseQueryResult<SessionInfo> {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: queryKeys.chatSession(key ?? ""),
    queryFn: () => getJson<SessionInfo>(chatUrl("/session", key ?? "")),
    enabled: key !== null,
  });
  useEffect(() => {
    if (key === null) return;
    return useTranscriptStore.subscribe((state, previous) => {
      const was = previous.conversations[key]?.running ?? false;
      if (was && !(state.conversations[key]?.running ?? false)) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.chatSession(key) });
      }
    });
  }, [key, queryClient]);
  return query;
}

export function useAddThread(orchestrator: string): UseMutationResult<ChatThread, Error, void> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => sendJson<ChatThread>("POST", chatUrl("/threads", orchestrator)),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: queryKeys.chatThreads(orchestrator) }),
  });
}

export function useRemoveThread(orchestrator: string): UseMutationResult<void, Error, ChatThread> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (thread: ChatThread) =>
      sendJson<void>("DELETE", `${chatUrl("/threads", orchestrator)}/${encodeURIComponent(thread.thread_id)}`),
    onSuccess: (_void, thread) => {
      forgetConversation(thread.name);
      useTranscriptStore.getState().drop(thread.name);
      void queryClient.invalidateQueries({ queryKey: queryKeys.chatThreads(orchestrator) });
    },
  });
}

export function useSetBackend(key: string): UseMutationResult<void, Error, string> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (backend: string) => {
      await sendJson("POST", chatUrl("/backend", key), { backend });
    },
    onSuccess: () => {
      void reloadConversation(key);
      void queryClient.invalidateQueries({ queryKey: queryKeys.chatSession(key) });
      // The hook only knows the chat key, so drop the whole threads family.
      void queryClient.invalidateQueries({ queryKey: ["chat", "threads"] });
    },
  });
}

export function useResumeSession(key: string): UseMutationResult<void, Error, string> {
  return useMutation({
    mutationFn: async (sessionId: string) => {
      if (useTranscriptStore.getState().conversations[key]?.running ?? false) throw new Error("the chat is running");
      await sendJson("POST", chatUrl("/resume", key), { session_id: sessionId });
    },
    onSuccess: () => void reloadConversation(key),
    onError: () => useTranscriptStore.getState().add(key, { kind: "error", text: "Could not resume that session." }),
  });
}

export async function uploadChatFile(name: string, file: File): Promise<string> {
  const url = `${chatUrl("/upload", name)}?filename=${encodeURIComponent(file.name)}`;
  const response = await fetch(url, { method: "POST", body: file });
  if (!response.ok) throw new HttpError(response.status, url);
  const body = (await response.json()) as { path: string };
  return body.path;
}
