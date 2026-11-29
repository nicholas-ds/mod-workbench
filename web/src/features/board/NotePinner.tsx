import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { boardUrl, sendJson } from "../../api/http";
import { queryKeys } from "../../api/keys";
import { BoardItem } from "../../api/queries";
import { useNoticeStore } from "../../app/notice";

interface NoteBody { readonly item: string; readonly x: number; readonly y: number; readonly text: string; }

interface NoteResult { readonly notified: boolean; }

interface Spot { readonly left: string; readonly top: string; readonly x: number; readonly y: number; }

interface Pin { readonly host: HTMLElement; readonly file: string; readonly spot: Spot; }

const spotIn = (host: HTMLElement, event: MouseEvent): Spot => {
  const bounds = host.getBoundingClientRect();
  return {
    left: `${event.clientX - bounds.left}px`,
    top: `${event.clientY - bounds.top}px`,
    x: (event.clientX - bounds.left) / bounds.width,
    y: (event.clientY - bounds.top) / bounds.height,
  };
};

function NoteBox(props: {
  readonly spot: Spot;
  readonly busy: boolean;
  readonly error: string | null;
  readonly onSave: (text: string) => void;
  readonly onDismiss: () => void;
}): JSX.Element {
  const field = useRef<HTMLTextAreaElement | null>(null);
  return (
    <div className="clay-small note-box" style={{ left: props.spot.left, top: props.spot.top }}
      onClick={(event) => event.stopPropagation()}>
      <textarea ref={field} className="clay-field" placeholder="note" rows={3} autoFocus
        onKeyDown={(event) => { if (event.key === "Escape") props.onDismiss(); }} />
      <div className="note-actions">
        <button type="button" className="clay-button clay-action" disabled={props.busy}
          onClick={() => props.onSave(field.current?.value ?? "")}>save</button>
        <button type="button" className="clay-button clay-quiet"
          onClick={props.onDismiss}>cancel</button>
      </div>
      {props.error ? <span className="note-error">{props.error}</span> : null}
    </div>
  );
}

export function NotePinner(props: {
  readonly mod: string;
  readonly id: string;
  readonly items: readonly BoardItem[];
}): JSX.Element | null {
  const [pin, setPin] = useState<Pin | null>(null);
  const [error, setError] = useState<string | null>(null);
  const showFlash = useNoticeStore((state) => state.showFlash);
  const queryClient = useQueryClient();
  const note = useMutation({
    mutationFn: (body: NoteBody) =>
      sendJson<NoteResult>("POST", `${boardUrl(props.mod, props.id)}/notes`, body),
    onSuccess: (result) => {
      setPin(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.board(props.mod, props.id) });
      showFlash(result.notified ? "Note sent. The agent was told."
        : "Note saved, but the agent was not told. No pane is registered for it.",
        result.notified ? "ok" : "failed");
    },
    onError: (cause: Error) => setError(String(cause)),
  });

  useEffect(() => {
    const onClick = (event: MouseEvent): void => {
      const source = event.target instanceof Element ? event.target : null;
      const card = source?.closest(".item");
      if (!(card instanceof HTMLElement) || source?.closest(".note-box")) return;
      const item = props.items.find((entry) => entry.file === card.dataset.file);
      if (!item) return;
      setError(null);
      setPin({ host: card, file: item.file, spot: spotIn(card, event) });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [props.items]);

  if (!pin) return null;
  return createPortal(
    <NoteBox spot={pin.spot} busy={note.isPending} error={error}
      onSave={(text) => {
        const trimmed = text.trim();
        if (!trimmed) { setPin(null); return; }
        note.mutate({ item: pin.file, x: pin.spot.x, y: pin.spot.y, text: trimmed });
      }}
      onDismiss={() => setPin(null)} />,
    pin.host,
    `${pin.file} ${pin.spot.left} ${pin.spot.top}`,
  );
}
