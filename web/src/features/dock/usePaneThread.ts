// The thread of a terminal pane: its messages as transcript items, plus the pane's working flag.
import { useQuery } from "@tanstack/react-query";
import { getJson, modUrl } from "../../api/http";
import { queryKeys } from "../../api/keys";
import { useMods } from "../../api/queries";
import { readActivity } from "../../shared/activity";
import { buildItem } from "../chat/transcriptFold";
import { PaneMessage, TranscriptItem } from "../chat/types";

interface MessagesBody { readonly messages: readonly PaneMessage[] }

type Draft = Pick<TranscriptItem, "kind" | "text">;

// Records arrive newest first (the server's read order); the reversal to render
// order lives here and nowhere else. One record is one exchange: the message,
// then the reply when one exists.
export function paneThreadItems(records: readonly PaneMessage[]): readonly TranscriptItem[] {
  const drafts: Draft[] = [];
  for (const record of [...records].reverse()) {
    drafts.push({ kind: "user", text: record.text });
    if (record.reply !== null) drafts.push({ kind: "text", text: record.reply });
  }
  return drafts.map((draft, index) => buildItem(draft, index));
}

export interface PaneThread {
  readonly items: readonly TranscriptItem[];
  readonly working: boolean;
}

export function usePaneThread(mod: string | null): PaneThread {
  const messages = useQuery({
    queryKey: queryKeys.messages(mod),
    queryFn: () => getJson<MessagesBody>(mod === null ? "/api/messages" : `${modUrl(mod)}/messages`),
  });
  const mods = useMods();
  const row = mods.data?.rows.find((entry) => entry.name === mod);
  return {
    items: paneThreadItems(messages.data?.messages ?? []),
    working: row !== undefined && readActivity(row).working,
  };
}
