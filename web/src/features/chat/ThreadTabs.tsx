import { ChatThread } from "./types";
import { useAddThread, useChatThreads, useRemoveThread } from "./chatQueries";

export interface ThreadTabsProps {
  readonly orchestrator: string;
  readonly chatName: string;
  select(orchestrator: string, chatName: string): void;
}

export function ThreadTabs(props: ThreadTabsProps): JSX.Element {
  const threads = useChatThreads(props.orchestrator).data ?? [];
  const add = useAddThread(props.orchestrator);
  const remove = useRemoveThread(props.orchestrator);
  const onAdd = (): void =>
    add.mutate(undefined, { onSuccess: (thread) => props.select(props.orchestrator, thread.name) });
  // The main tab always remains, so it is the first remaining tab after a removal.
  const onRemove = (thread: ChatThread): void =>
    remove.mutate(thread, { onSuccess: () => {
      if (props.chatName === thread.name) props.select(props.orchestrator, props.orchestrator);
    } });
  const segment = (key: string, name: string, label: string, thread?: ChatThread): JSX.Element => (
    <span key={key} className={"thread-seg" + (name === props.chatName ? " is-selected" : "")}>
      <button type="button" className="thread-tab" data-mark={thread?.mark ? thread.mark : undefined}
        aria-current={name === props.chatName ? "true" : undefined}
        onClick={() => props.select(props.orchestrator, name)}>{label}</button>
      {thread ? (
        <button type="button" className="thread-tab-close" title="Close thread"
          aria-label={`Close ${thread.label}`} onClick={() => onRemove(thread)}>×</button>
      ) : null}
    </span>);
  return (
    <div className="thread-tabs">
      {segment(props.orchestrator, props.orchestrator, "main")}
      {threads.map((thread) => segment(thread.thread_id, thread.name, thread.label, thread))}
      <button type="button" className="thread-tab-add" aria-label="New thread" disabled={add.isPending}
        onClick={onAdd}>+</button>
    </div>
  );
}
