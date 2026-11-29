import { useComposer } from "./useComposer";

export interface ChatFormProps {
  readonly chatKey: string | null;
  readonly running: boolean;
  readonly droppedPaths?: readonly string[];
  onSend(text: string): void;
  onStop?(): void;
}

export function ChatForm(props: ChatFormProps): JSX.Element {
  const composer = useComposer(props);
  return (
    <form className="chat-form" onSubmit={composer.onSubmit}>
      {composer.attach.button("chat-clip")}
      <div className="chat-input-wrap">
        {composer.pickers.lists}
        <textarea ref={composer.input} className="clay-field chat-input" value={composer.text} disabled={!composer.ready}
          onChange={(event) => composer.setText(event.target.value)} onPaste={composer.attach.onPaste}
          onFocus={composer.pickers.onFocus} onKeyDown={composer.onKeyDown} />
      </div>
      <button type="submit" className="clay-button chat-send" disabled={!composer.ready}>send</button>
      <button type="button" className="clay-button clay-quiet chat-stop" disabled={composer.ready}
        onClick={() => props.onStop?.()}>stop</button>
    </form>
  );
}
