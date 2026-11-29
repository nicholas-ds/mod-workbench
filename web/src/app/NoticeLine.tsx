import { useEffect } from "react";
import { useNoticeStore } from "./notice";

const SHOW_MS = 6000;

export function NoticeLine(): JSX.Element {
  const { notice, flash, clearFlash } = useNoticeStore();
  useEffect(() => {
    if (!flash) return;
    const timer = window.setTimeout(clearFlash, SHOW_MS);
    return () => window.clearTimeout(timer);
  }, [flash, clearFlash]);
  return (
    <>
      <div id="notice">{notice}</div>
      <div id="flash" key={flash?.serial} className={flash ? `flash is-${flash.kind} wobble-once` : "flash"}
        role="status" aria-live="polite">{flash?.text}</div>
    </>
  );
}
