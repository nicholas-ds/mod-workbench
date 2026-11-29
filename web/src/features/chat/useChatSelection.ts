import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { useOrchestrators } from "./chatQueries";

const TARGET_KEY = "wb-chat-target";

const threadKey = (orchestrator: string): string => `wb-chat-thread-${orchestrator}`;

const readStore = (key: string): string | null => {
  try { return localStorage.getItem(key); } catch { return null; }
};

const writeStore = (key: string, value: string): void => {
  try { localStorage.setItem(key, value); } catch {}
};

// The orchestrator's saved thread, so a switch can reopen where the author was.
export function storedThreadName(orchestrator: string): string | null {
  return readStore(threadKey(orchestrator));
}

export interface ChatSelection {
  readonly orchestrator: string | null;
  readonly chatName: string | null;
  select(orchestrator: string, chatName: string): void;
}

export function useChatSelection(): ChatSelection {
  const [params, setParams] = useSearchParams();
  const names = (useOrchestrators().data ?? []).map((item) => item.name);
  const requested = params.get("o") ?? readStore(TARGET_KEY);
  const orchestrator = names.includes(requested ?? "") ? requested : names[0] ?? null;
  const chatName = params.get("t")
    ?? (orchestrator === null ? null : readStore(threadKey(orchestrator)))
    ?? orchestrator;
  const select = useCallback((nextOrchestrator: string, nextChat: string): void => {
    setParams((previous) => {
      previous.set("o", nextOrchestrator);
      previous.set("t", nextChat);
      return previous;
    }, { replace: true });
    writeStore(TARGET_KEY, nextOrchestrator);
    writeStore(threadKey(nextOrchestrator), nextChat);
  }, [setParams]);
  return { orchestrator, chatName, select };
}
