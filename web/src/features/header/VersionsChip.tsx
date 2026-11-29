import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getJson, sendJson } from "../../api/http";
import { queryKeys } from "../../api/keys";
import { FloatingPanel } from "../../shared/FloatingPanel";

interface VersionEntry {
  readonly name: string;
  readonly installed: string;
  readonly latest: string;
  readonly update_available: boolean;
  readonly note: string;
}

const ARROW = "\u2192";

export function VersionsChip(): JSX.Element | null {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: queryKeys.versions(),
    queryFn: () => getJson<{ versions: readonly VersionEntry[] }>("/api/versions"),
  });
  const refresh = useMutation({
    mutationFn: () => sendJson<{ versions: readonly VersionEntry[] }>("POST", "/api/versions/refresh"),
    onSuccess: (body) => queryClient.setQueryData(queryKeys.versions(), body),
  });
  const entries = query.data?.versions ?? [];
  const count = entries.filter((entry) => entry.update_available).length;
  if (count === 0) return null;
  return (
    <FloatingPanel open={open} onOpenChange={setOpen} className="versions-panel clay-small"
      trigger={<button className="clay-button clay-quiet versions-chip" type="button" onClick={() => setOpen((value) => !value)}>
        updates: {count}
      </button>}>
      {entries.map((entry) => (
        <div key={entry.name} className={entry.update_available ? "versions-row is-update" : "versions-row"}>
          <span className="versions-name">{entry.name}</span>
          <span className="versions-installed">{entry.installed}</span>
          <span className="versions-arrow">{ARROW}</span>
          <span className="versions-latest">{entry.latest}</span>
          {entry.note && <span className="versions-note">{entry.note}</span>}
        </div>
      ))}
      <button className="clay-button clay-quiet" type="button" onClick={() => refresh.mutate()}>check again</button>
    </FloatingPanel>
  );
}
