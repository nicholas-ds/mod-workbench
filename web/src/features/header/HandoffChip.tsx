import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { sendJson } from "../../api/http";
import { queryKeys } from "../../api/keys";
import { HandoffRow, useHandoff } from "../../api/queries";
import { useNoticeStore } from "../../app/notice";
import { FloatingPanel } from "../../shared/FloatingPanel";

export function HandoffChip(): JSX.Element | null {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const showFlash = useNoticeStore((state) => state.showFlash);
  const handoff = useHandoff();
  const nudge = useMutation({
    mutationFn: (row: HandoffRow) => sendJson("POST", "/api/handoff/nudge", { kind: row.kind, target: row.target }),
    onSuccess: (_nudged, row) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.handoff() });
      showFlash(`Asked ${row.label}.`, "ok");
    },
    onError: (error) => showFlash(`Ask failed: ${error.message}`, "failed"),
  });
  if (!handoff.data || handoff.data.total === 0) return null;
  return (
    <FloatingPanel open={open} onOpenChange={setOpen} className="handoff-panel clay-small"
      trigger={<button className="clay-button clay-quiet handoff-chip" type="button" aria-haspopup="true" onClick={() => setOpen((value) => !value)}>
        handoff {handoff.data.total}
      </button>}>
      <h3 className="panel-title">Research handoff</h3>
      {handoff.data.rows.map((row) => (
        <div key={row.kind + row.target} className="handoff-row">
          <span className="handoff-label">{row.label}</span>
          <span className="handoff-count">{countText(row)}</span>
          <button className="clay-button handoff-ask" type="button" disabled={nudge.isPending && nudge.variables === row} onClick={() => nudge.mutate(row)}>
            Ask {row.label}
          </button>
          <ul className="handoff-items">
            {row.items.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </div>
      ))}
    </FloatingPanel>
  );
}

function countText(row: HandoffRow): string {
  const n = row.items.length;
  const plural = n === 1 ? "" : "s";
  if (row.kind === "files") return `${n} file${plural} not picked up`;
  return `${n} open request${plural}`;
}
