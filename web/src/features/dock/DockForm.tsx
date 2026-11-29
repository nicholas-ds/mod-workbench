import { Composer } from "../chat/useComposer";

export function DockForm(props: { readonly composer: Composer; readonly onStop?: () => void }): JSX.Element {
  const c = props.composer;
  return (
    <>
      {c.pickers.lists}
      <textarea ref={c.input} className="clay-field dock-input" placeholder="Message to the orchestrator"
        value={c.text} disabled={!c.ready}
        onChange={(event) => c.setText(event.target.value)} onPaste={c.attach.onPaste}
        onFocus={c.pickers.onFocus} onKeyDown={c.onKeyDown} />
      <div className="dock-actions">
        <button type="button" className="clay-button dock-send" disabled={!c.ready} onClick={c.send}>send</button>
        {c.attach.button()}
        <button type="button" className="clay-button clay-quiet dock-stop" disabled={c.ready} onClick={props.onStop}>stop</button>
      </div>
    </>
  );
}
