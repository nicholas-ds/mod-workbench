import { RefObject, useEffect, useRef } from "react";

const NEAR_BOTTOM_PX = 40;

export function useStickToBottom(ref: RefObject<HTMLElement>, openKey: string | null, contentVersion: unknown): void {
  // Tracked on scroll events, before new content renders, like the old measure-then-replace order.
  const nearBottom = useRef(false);
  const pin = () => { const el = ref.current; if (el) el.scrollTop = el.scrollHeight; };
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onScroll = () => { nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight <= NEAR_BOTTOM_PX; };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [ref]);
  useEffect(() => { nearBottom.current = true; pin(); }, [openKey, ref]);
  useEffect(() => { if (nearBottom.current) pin(); }, [contentVersion, ref]);
}
