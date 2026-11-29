import { useBackends, useSessionInfo, useSetBackend } from "./chatQueries";
import { useTranscriptStore } from "./transcriptStore";

export function BackendToggle(props: { readonly chatKey: string | null }): JSX.Element | null {
  const backends = useBackends().data ?? [];
  const active = useSessionInfo(props.chatKey).data?.backend ?? null;
  const running = useTranscriptStore((state) => props.chatKey !== null && (state.conversations[props.chatKey]?.running ?? false));
  const flip = useSetBackend(props.chatKey ?? "");
  return (
    <div className="backend-toggle">
      {backends.map((traits) => (
        <button
          key={traits.key}
          type="button"
          className={`backend-seg${traits.key === active ? " is-active" : ""}`}
          aria-pressed={traits.key === active}
          onClick={() => { if (props.chatKey !== null && traits.key !== active && !running) flip.mutate(traits.key); }}
        >
          {traits.label}
        </button>
      ))}
    </div>
  );
}
