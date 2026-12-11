import { useEffect, useState } from "react";
import { useSessionInfo } from "./chatQueries";

const COPY_MS = 1200;
const NO_SESSION = "no session yet";
const SHORT_LEN = 8;
const WINDOWS_PATH = /^[a-zA-Z]:/;

// One short word for the chip: drop a "word_" prefix, keep the first characters. The full id stays in the title.
function shortId(id: string): string {
  return id.replace(/^[a-z]+_/, "").slice(0, SHORT_LEN);
}

export function SessionIdChip(props: { readonly chatKey: string | null }): JSX.Element | null {
  const info = useSessionInfo(props.chatKey).data;
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPY_MS);
    return () => clearTimeout(timer);
  }, [copied]);
  const id = info?.session_id ?? "";
  const command = resumeCommand(info?.folder ?? "", id);
  const copy = () => {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(command).catch(() => {});
    setCopied(true);
  };
  return (
    <>
      <button className="session-chip" type="button" disabled={id === ""} title={id === "" ? undefined : `click to copy: ${command}`} onClick={copy}>
        {id === "" ? NO_SESSION : copied ? "copied" : shortId(id)}
      </button>
      <ContextMeter percent={info?.context_percent ?? null} />
    </>
  );
}

function ContextMeter(props: { readonly percent: number | null }): JSX.Element | null {
  if (props.percent === null) return <span className="context-meter" hidden />;
  return (
    <span className="context-meter" title={`${props.percent.toFixed(1)}% of the context window is in use`}>
      {Math.round(props.percent)}% context
    </span>
  );
}

function resumeCommand(folder: string, id: string): string {
  const path = WINDOWS_PATH.test(folder) ? folder.replaceAll("/", "\\") : folder;
  return `cd "${path}" && claude --resume ${id}`;
}
