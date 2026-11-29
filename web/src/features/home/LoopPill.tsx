import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { modUrl, sendJson } from "../../api/http";
import { queryKeys } from "../../api/keys";
import type { Loop } from "../../api/queries";
import { FloatingPanel } from "../../shared/FloatingPanel";

const LABEL: Record<string, string> = { sending: "Sending", got_it: "Got it", working: "Working", done: "Done", stuck: "Stuck" };
const MIN_S = 60;
const HOUR_S = 3600;

const useNow = (stepMs: number): number => {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), stepMs);
    return () => window.clearInterval(timer);
  }, [stepMs]);
  return now;
};

const pillText = (loop: Loop, now: number): string => {
  const age = pillAge(loop.since, now);
  return `${LABEL[loop.stage] ?? String(loop.stage ?? "")}${loop.reason ? ` · ${loop.reason}` : ""}${age ? ` ${age}` : ""}`;
};

const pillAge = (since: string, now: number): string => {
  const start = Date.parse(since);
  if (Number.isNaN(start)) return "";
  const seconds = Math.max(0, Math.floor((now - start) / 1000));
  return seconds < MIN_S ? `${seconds}s` : seconds < HOUR_S ? `${Math.floor(seconds / MIN_S)}m` : `${Math.floor(seconds / HOUR_S)}h`;
};

export function LoopPill(props: { readonly mod: string; readonly loops: readonly Loop[] }): JSX.Element | null {
  const [open, setOpen] = useState(false);
  const now = useNow(30_000);
  const client = useQueryClient();
  const retry = useMutation({
    mutationFn: (noticeId: string) => sendJson("POST", `${modUrl(props.mod)}/notices/${encodeURIComponent(noticeId)}/retry`),
    onSuccess: () => void client.invalidateQueries({ queryKey: queryKeys.loops(props.mod) }),
  });
  const loop = props.loops[0];
  if (!loop) return null;
  return (
    <i className="loop-slot">
      <FloatingPanel open={open} onOpenChange={setOpen} className="loop-popover"
        trigger={<i
          className={`loop-pill loop-${String(loop.stage ?? "").replaceAll("_", "-")}`} tabIndex={0}
          title={[loop.board, loop.last_action, loop.summary].filter(Boolean).join(" · ")}
          onClick={(event) => { event.stopPropagation(); setOpen((value) => !value); }}
        >
          <i className="loop-dot" />
          {pillText(loop, now)}
          {props.loops.length > 1 && <i className="loop-more">+{props.loops.length - 1}</i>}
        </i>}
      >
        {props.loops.map((entry) => (
          <div key={entry.notice_id} className="loop-entry">
            <b className="loop-board">{entry.board}</b>
            {entry.reason && <p className="loop-reason">{entry.reason}</p>}
            {entry.summary && <p className="loop-summary">{entry.summary}</p>}
            {entry.can_retry && (
              <button className="loop-retry" type="button" onClick={() => { retry.mutate(entry.notice_id); setOpen(false); }}>Retry</button>
            )}
          </div>
        ))}
      </FloatingPanel>
    </i>
  );
}
