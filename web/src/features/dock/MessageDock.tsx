import { useMemo } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { sendJson } from "../../api/http";
import { queryKeys } from "../../api/keys";
import { useNoticeStore } from "../../app/notice";
import { useViewContext, ViewContext } from "../../app/viewContext";
import { useOrchestrators } from "../chat/chatQueries";
import { sendChat, stopChat, useOpenConversation } from "../chat/chatStream";
import { useComposer } from "../chat/useComposer";
import { SessionIdChip } from "../chat/SessionIdChip";
import { TranscriptView } from "../chat/TranscriptView";
import { DockChips } from "./DockChips";
import { DockForm } from "./DockForm";
import { DockFrame } from "./DockFrame";
import { useDockStore } from "./dockStore";
import { targetLabels, useDockTarget } from "./dockTargets";
import { TargetPicker } from "./TargetPicker";
import { usePaneThread } from "./usePaneThread";

const MAIN_TARGET = "main-orchestrator";
const PLATFORM_UPLOAD_NAME = "main";
const CONTEXT_PREFIX = "(The author is looking at board ";

interface SentMessage { readonly delivered: boolean }

export function sdkPrompt(context: ViewContext, typedText: string): string {
  const { board, item, question } = context;
  if (board === null || typedText.startsWith("/")) return typedText;
  return `${CONTEXT_PREFIX}${board}, item ${item}, question ${question}. Leave out parts that are null.)\n${typedText}`;
}

export function MessageDock(): JSX.Element {
  const context = useViewContext();
  const { label, target, panes } = useDockTarget();
  const pick = useDockStore((state) => state.pick);
  const orchestrators = useOrchestrators();
  const queryClient = useQueryClient();
  const showFlash = useNoticeStore((state) => state.showFlash);
  const sdkName = target?.kind === "sdk" ? target.name : null;
  const paneName = target?.kind === "pane" ? target.name : MAIN_TARGET;
  const paneMod = panes.find((entry) => entry.name === paneName)?.mod ?? null;
  const conversation = useOpenConversation(sdkName);
  const paneThread = usePaneThread(paneMod);
  const labels = useMemo(() => targetLabels((orchestrators.data ?? []).map((entry) => entry.name), panes), [orchestrators.data, panes]);
  const sendToPane = useMutation({
    mutationFn: (text: string) => {
      const { view, board, item, question } = context;
      return sendJson<SentMessage>("POST", "/api/messages", { text, context: { view, board, item, question }, target: paneName });
    },
    onSuccess: (result) => {
      if (result.delivered) showFlash(`Message sent to ${label || paneName}.`, "ok");
      else showFlash(`Message saved, but the ${label || paneName} pane was not reached.`, "failed");
    },
    onError: () => showFlash("Message not sent.", "failed"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.messages(paneMod) }),
  });
  const items = sdkName === null ? paneThread.items : conversation.items;
  const running = sdkName === null ? paneThread.working : conversation.running;
  const chatKey = sdkName ?? `pane:${paneName}`;
  const composer = useComposer({
    chatKey, running: sdkName === null ? false : running,
    uploadName: sdkName ?? paneMod ?? PLATFORM_UPLOAD_NAME,
    onSend: (text) => (sdkName === null ? sendToPane.mutate(text) : void sendChat(sdkName, sdkPrompt(context, text), text)),
  });
  return (
    <DockFrame dropping={composer.attach.dropping} dropHandlers={composer.attach.dropHandlers}
      headExtra={<SessionIdChip chatKey={sdkName} />}
      tail={<TargetPicker labels={labels} value={label} onPick={pick} />}>
      <div className="dock-thread"><TranscriptView chatKey={chatKey} items={items} layout="exchange" working={running} agentsFor={sdkName ?? paneMod} /></div>
      <DockChips />
      <DockForm composer={composer} onStop={sdkName === null ? undefined : () => void stopChat(sdkName)} />
    </DockFrame>
  );
}
