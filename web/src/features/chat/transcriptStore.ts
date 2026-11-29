import { create } from "zustand";
import { useShallow } from "zustand/react/shallow";
import { ChatEvent, Conversation, NewItem, TranscriptItem } from "./types";
import { buildItem, foldEvent, mapEvents, settleItem } from "./transcriptFold";

interface TranscriptState {
  readonly conversations: Readonly<Record<string, Conversation>>;
  add(key: string, item: NewItem): void;
  apply(key: string, event: ChatEvent): void;
  replaceFromHistory(key: string, events: readonly ChatEvent[]): void;
  settle(key: string, requestId: string, outcome: string): void;
  clear(key: string): void;
  drop(key: string): void;
  setRunning(key: string, running: boolean, jobsRunning?: number): void;
}

const EMPTY: Conversation = Object.freeze({
  items: Object.freeze<readonly TranscriptItem[]>([]),
  running: false, jobsRunning: 0,
});

let nextId = 1;
const allocate = (): number => { const id = nextId; nextId += 1; return id; };

const emptyConversation = (): Conversation => ({ items: [], running: false, jobsRunning: 0 });

// Skips the notification when the fold leaves the conversation untouched.
function update(key: string, fold: (conversation: Conversation) => Conversation): void {
  useTranscriptStore.setState((state) => {
    const conversation = state.conversations[key] ?? emptyConversation();
    const next = fold(conversation);
    if (next === conversation) return state;
    return { conversations: { ...state.conversations, [key]: next } };
  });
}

const replaceItems = (conversation: Conversation, items: readonly TranscriptItem[]): Conversation =>
  ({ ...conversation, items });

export const useTranscriptStore = create<TranscriptState>((set) => ({
  conversations: {},
  add: (key, item) => update(key, (conversation) => replaceItems(conversation,
    [...conversation.items, buildItem(item, allocate())])),
  apply: (key, event) => update(key, (conversation) => replaceItems(conversation,
    foldEvent(conversation.items, event, allocate))),
  replaceFromHistory: (key, events) => update(key, (conversation) => replaceItems(conversation,
    mapEvents(events, allocate))),
  settle: (key, requestId, outcome) => update(key, (conversation) => replaceItems(conversation,
    settleItem(conversation.items, requestId, outcome))),
  clear: (key) => update(key, (conversation) => replaceItems(conversation, [])),
  drop: (key) => set((state) => {
    if (!(key in state.conversations)) return state;
    const conversations = { ...state.conversations };
    delete conversations[key];
    return { conversations };
  }),
  setRunning: (key, running, jobsRunning) => update(key, (conversation) => {
    if (running === conversation.running && jobsRunning === undefined) return conversation;
    return { ...conversation, running, jobsRunning: jobsRunning ?? conversation.jobsRunning };
  }),
}));

export function useConversation(key: string | null): Conversation {
  return useTranscriptStore((state) => (key === null ? EMPTY : state.conversations[key] ?? EMPTY));
}

export function useBusyKeys(): readonly string[] {
  return useTranscriptStore(useShallow((state) => Object.keys(state.conversations).filter((key) => {
    const conversation = state.conversations[key];
    return conversation.running || conversation.jobsRunning > 0;
  })));
}
