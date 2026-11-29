import { RefObject, useEffect, useRef } from "react";
import { clearDockPosition, setDockPosition } from "./useDockDrag";

const IDLE_MS = 200;
const PULL = 520;
const AIR_DRAG = 1.3;
const SETTLE_DRAG = 9;
const SETTLE_RADIUS = 48;
const SNAP_DISTANCE = 0.5;
const SNAP_SPEED = 6;
const MAX_STEP_S = 0.05;
const RAIL_INSET = 14;
const GAP_BELOW_RAIL = 16;
const GAP_RIGHT_OF_PILL = 16;

interface Corner { readonly left: number; readonly top: number; }

// Rest corner of the collapsed button: right of the active chat pill in chat view, else below the rail.
function anchoredCorner(dock: HTMLElement): Corner | null {
  const pill = document.querySelector(".chat-head") !== null ? document.querySelector('.top-nav [aria-current="page"]') : null;
  if (pill !== null) { const box = pill.getBoundingClientRect(); return { left: box.right + GAP_RIGHT_OF_PILL, top: box.top + (box.height - dock.offsetHeight) / 2 }; }
  const rail = document.querySelector(".rail");
  if (rail === null) return null;
  const box = rail.getBoundingClientRect();
  return { left: box.left + RAIL_INSET, top: box.bottom + GAP_BELOW_RAIL };
}

export function useDockGravity(dockRef: RefObject<HTMLElement>) {
  const held = useRef(false), placed = useRef(false);
  const velocity = useRef({ x: 0, y: 0 });
  const frame = useRef<number | null>(null);
  const idleUntil = useRef(0), lastTime = useRef(0);
  const collapsed = useRef(false);

  const fall = (dock: HTMLElement, target: Corner, seconds: number): boolean => {
    const rect = dock.getBoundingClientRect();
    const dx = target.left - rect.left, dy = target.top - rect.top;
    const distance = Math.hypot(dx, dy);
    if (distance < SNAP_DISTANCE && Math.hypot(velocity.current.x, velocity.current.y) < SNAP_SPEED) {
      velocity.current = { x: 0, y: 0 };
      setDockPosition(dock, target.left, target.top);
      return true;
    }
    const pull = distance > 0 ? PULL / distance : 0, airDrag = Math.exp(-(distance < SETTLE_RADIUS ? SETTLE_DRAG : AIR_DRAG) * seconds);
    velocity.current = { x: (velocity.current.x + dx * pull * seconds) * airDrag, y: (velocity.current.y + dy * pull * seconds) * airDrag };
    setDockPosition(dock, rect.left + velocity.current.x * seconds, rect.top + velocity.current.y * seconds);
    return false;
  };

  const step = (time: number): void => {
    frame.current = null;
    const dock = dockRef.current!;
    if (!collapsed.current || held.current) return;
    const target = anchoredCorner(dock);
    if (target === null) return clearDockPosition(dock);
    if (!placed.current) { placed.current = true; velocity.current = { x: 0, y: 0 }; setDockPosition(dock, target.left, target.top); return; }
    if (time < idleUntil.current) { frame.current = requestAnimationFrame(step); return; }
    const settled = fall(dock, target, Math.min((time - lastTime.current) / 1000, MAX_STEP_S));
    lastTime.current = time;
    if (!settled) frame.current = requestAnimationFrame(step);
  };

  const wake = (): void => {
    if (frame.current !== null || !collapsed.current) return;
    lastTime.current = performance.now();
    frame.current = requestAnimationFrame(step);
  };

  useEffect(() => {
    const dock = dockRef.current!;
    const events = new AbortController(), release = (): void => { held.current = false; idleUntil.current = performance.now() + IDLE_MS; wake(); };
    dock.addEventListener("pointerenter", () => { held.current = true; velocity.current = { x: 0, y: 0 }; }, { signal: events.signal });
    dock.addEventListener("pointerleave", release, { signal: events.signal });
    window.addEventListener("resize", wake, { signal: events.signal });
    if (document.fonts) { document.fonts.ready.then(wake); document.fonts.addEventListener("loadingdone", wake, { signal: events.signal }); }
    const observer = new MutationObserver(wake); observer.observe(document.body, { childList: true, subtree: true });
    return () => { events.abort(); observer.disconnect(); if (frame.current !== null) cancelAnimationFrame(frame.current); };
  }, []);

  return {
    applyCollapsed: (nowCollapsed: boolean): void => {
      collapsed.current = nowCollapsed;
      if (!nowCollapsed) return;
      const dock = dockRef.current!, target = anchoredCorner(dock);
      if (target === null) clearDockPosition(dock); else setDockPosition(dock, target.left, target.top);
      wake();
    },
  };
}
