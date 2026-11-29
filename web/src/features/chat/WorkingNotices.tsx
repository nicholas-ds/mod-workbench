import { useEffect, useState } from "react";
import { useAgents } from "../../api/queries";
import { useDockStore } from "../dock/dockStore";
import { WorkingPill } from "./WorkingPill";
import { useBusyKeys } from "./transcriptStore";

const REPLIED_MS = 3000;
const RUNNING_STATE = "running";

type Phase = "working" | "replied" | null;

function WorkingNotice(props: { readonly label: string; readonly running: boolean; readonly onOpen: () => void }): JSX.Element | null {
  const [phase, setPhase] = useState<Phase>(props.running ? "working" : null);
  useEffect(() => {
    if (props.running) setPhase("working");
    else setPhase((current) => (current === "working" ? "replied" : current));
  }, [props.running]);
  useEffect(() => {
    if (phase !== "replied") return;
    const timer = setTimeout(() => setPhase(null), REPLIED_MS);
    return () => clearTimeout(timer);
  }, [phase]);
  if (phase === null) return null;
  const working = phase === "working";
  return (
    <div className="working-slot">
      <WorkingPill
        label={working ? props.label : `${props.label} replied`}
        className={working ? "ping" : "ping is-done"}
        onClick={props.onOpen}
      />
    </div>
  );
}

function OrchestratorNotice(): JSX.Element | null {
  const busyKeys = useBusyKeys();
  return (
    <WorkingNotice
      label="orchestrator"
      running={busyKeys.length > 0}
      onOpen={() => { if (busyKeys.length > 0) useDockStore.getState().openLabel(busyKeys[0]); }}
    />
  );
}

function AgentsNotice(): JSX.Element | null {
  const agents = useAgents().data ?? [];
  const target = agents.find((agent) => agent.shown_state === RUNNING_STATE) ?? null;
  return (
    <WorkingNotice
      label="agents"
      running={target !== null}
      onOpen={() => { if (target !== null) useDockStore.getState().openFolder(target.cwd); }}
    />
  );
}

export function WorkingNotices(): JSX.Element | null {
  return (<><OrchestratorNotice /><AgentsNotice /></>);
}
