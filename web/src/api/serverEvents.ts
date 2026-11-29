import { useEffect } from "react";
import { QueryClient, useQueryClient } from "@tanstack/react-query";

export type ServerEventKind = "board" | "loops" | "status" | "tracking" | "messages" | "agents";

export interface ServerEvent {
  readonly mod: string | null;
  readonly id: string | null;
}

const KINDS: readonly ServerEventKind[] = ["board", "loops", "status", "tracking", "messages", "agents"];

const STALE_KEYS: Record<ServerEventKind, (event: ServerEvent) => readonly (readonly unknown[])[]> = {
  board: (e) => [["mods"], ["boards", e.mod], ["board", e.mod, e.id]],
  loops: (e) => [["loops", e.mod]],
  status: () => [["mods"]],
  tracking: () => [["overview"], ["handoff"]],
  messages: (e) => [["messages", e.mod], ["messages", null]],
  agents: () => [["agents"]],
};

export function invalidateFor(client: QueryClient, kind: ServerEventKind, event: ServerEvent): void {
  for (const queryKey of STALE_KEYS[kind](event)) void client.invalidateQueries({ queryKey: [...queryKey] });
}

export function useServerEvents(): void {
  const client = useQueryClient();
  useEffect(() => {
    const source = new EventSource("/api/events");
    for (const kind of KINDS) {
      source.addEventListener(kind, (message) =>
        invalidateFor(client, kind, JSON.parse((message as MessageEvent<string>).data) as ServerEvent));
    }
    return () => source.close();
  }, [client]);
}
