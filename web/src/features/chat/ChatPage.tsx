import { useEffect, useRef, useState } from "react";
import { BackendToggle } from "./BackendToggle";
import { ChatForm } from "./ChatForm";
import { useOrchestrators } from "./chatQueries";
import { sendChat, stopChat, useOpenConversation } from "./chatStream";
import { SessionIdChip } from "./SessionIdChip";
import { ThreadTabs } from "./ThreadTabs";
import { TranscriptView } from "./TranscriptView";
import { useChatSelection, storedThreadName } from "./useChatSelection";
import { useStickToBottom } from "./useStickToBottom";
import { useUploadAttach } from "./useUploadAttach";

// The newest message wobbles when exactly one item landed, like the old refresh did.
function useWobbleNewest(count: number, chatName: string | null): boolean {
  const [wobble, setWobble] = useState(false);
  const last = useRef({ key: chatName, count });
  useEffect(() => {
    const previous = last.current;
    last.current = { key: chatName, count };
    setWobble(previous.key === chatName && count === previous.count + 1);
  }, [count, chatName]);
  return wobble;
}

export function ChatPage(): JSX.Element {
  const { orchestrator, chatName, select } = useChatSelection();
  const orchestrators = useOrchestrators();
  const conversation = useOpenConversation(chatName);
  const scroll = useRef<HTMLDivElement | null>(null);
  const wobble = useWobbleNewest(conversation.items.length, chatName);
  useStickToBottom(scroll, chatName, conversation.items);
  const [droppedPaths, setDroppedPaths] = useState<readonly string[]>([]);
  const attach = useUploadAttach({ uploadName: chatName, errorKey: chatName,
    append: (paths) => setDroppedPaths((current) => [...current, ...paths]) });
  return (
    <section className="clay chat">
      <header className="chat-head">
        <h2 className="panel-title">chat</h2>
        <div className="chat-switch">
          {(orchestrators.data ?? []).map((item) => (
            <button key={item.name} type="button"
              className={"stage-tab" + (item.name === orchestrator ? " is-selected" : "")}
              aria-current={item.name === orchestrator ? "true" : "false"}
              onClick={() => select(item.name, storedThreadName(item.name) ?? item.name)}>
              {item.name}
            </button>))}
        </div>
        <BackendToggle chatKey={chatName} />
        <SessionIdChip chatKey={chatName} />
      </header>
      {orchestrator !== null ? (
        <ThreadTabs orchestrator={orchestrator} chatName={chatName ?? orchestrator} select={select} />
      ) : null}
      <div className={"chat-holder" + (attach.dropping ? " is-dropping" : "")} {...attach.dropHandlers}>
        <div className="chat-thread" role="log" aria-live="polite" ref={scroll}>
          {chatName !== null ? (
            <TranscriptView chatKey={chatName} items={conversation.items} layout="flat"
              working={conversation.running} agentsFor={chatName} wobbleNewest={wobble} />
          ) : orchestrators.isError ? (
            <div className="chat-message is-error">{String(orchestrators.error)}</div>
          ) : null}
        </div>
      </div>
      {chatName !== null ? (
        <ChatForm chatKey={chatName} running={conversation.running} droppedPaths={droppedPaths}
          onSend={(text) => void sendChat(chatName, text)} onStop={() => void stopChat(chatName)} />
      ) : null}
    </section>
  );
}
