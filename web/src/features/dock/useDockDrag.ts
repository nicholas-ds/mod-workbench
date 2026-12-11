import { PointerEvent as ReactPointerEvent, RefObject, useEffect, useRef, useState } from "react";

const DRAG_THRESHOLD_PX = 4;
const MIN_WIDTH_PX = 447.444; // the width the author fixed the popup at; it may not shrink below this
const MIN_HEIGHT_PX = 405.333; // the height the author fixed the popup at; it may not shrink below this
const POS_KEY = "wb-dock-pos-open";
const SIZE_KEY = "wb-dock-size";

export function setDockPosition(element: HTMLElement, x: number, y: number): void {
  element.style.right = element.style.bottom = "auto";
  element.style.left = `${x}px`;
  element.style.top = `${y}px`;
}

export function clearDockPosition(element: HTMLElement): void {
  element.style.left = element.style.top = element.style.right = element.style.bottom = "";
}
function readStored(key: string): Record<string, unknown> | null {
  try { const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? ""); return parsed !== null && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null; } catch { return null; }
}
function writeStored(key: string, value: Record<string, number>): void {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage may throw; drag and resize still work */ }
}

export function useDockDrag(dockRef: RefObject<HTMLElement>) {
  const [resizing, setResizing] = useState(false);
  const drag = useRef({ pointerId: null as number | null, moved: false, startX: 0, startY: 0, offsetX: 0, offsetY: 0 });
  const size = useRef({ pointerId: null as number | null, startX: 0, startY: 0, startWidth: 0, startHeight: 0 });
  const persistent = useRef(true);

  const place = (x: number, y: number): void => {
    const dock = dockRef.current!;
    const maxX = Math.max(0, window.innerWidth - dock.offsetWidth), maxY = Math.max(0, window.innerHeight - dock.offsetHeight);
    setDockPosition(dock, Math.min(Math.max(x, 0), maxX), Math.min(Math.max(y, 0), maxY));
  };

  const applySize = (width: number, height: number): void => {
    const dock = dockRef.current!;
    const maxWidth = Math.max(MIN_WIDTH_PX, window.innerWidth - dock.offsetLeft), maxHeight = Math.max(MIN_HEIGHT_PX, window.innerHeight - dock.offsetTop);
    dock.style.width = `${Math.min(Math.max(width, MIN_WIDTH_PX), maxWidth)}px`; dock.style.height = `${Math.min(Math.max(height, MIN_HEIGHT_PX), maxHeight)}px`;
  };

  useEffect(() => {
    const events = new AbortController();
    const movePointer = (event: PointerEvent): void => {
      if (event.pointerId === drag.current.pointerId) {
        if (!drag.current.moved && Math.hypot(event.clientX - drag.current.startX, event.clientY - drag.current.startY) < DRAG_THRESHOLD_PX) return;
        drag.current.moved = true;
        dockRef.current!.setPointerCapture(event.pointerId);
        place(event.clientX - drag.current.offsetX, event.clientY - drag.current.offsetY);
      } else if (event.pointerId === size.current.pointerId) {
        applySize(size.current.startWidth + event.clientX - size.current.startX, size.current.startHeight + event.clientY - size.current.startY);
      }
    };
    const endPointer = (event: PointerEvent): void => {
      if (event.pointerId === drag.current.pointerId) {
        drag.current.pointerId = null;
        const dock = dockRef.current!;
        if (drag.current.moved && persistent.current) writeStored(POS_KEY, { x: dock.offsetLeft, y: dock.offsetTop });
      } else if (event.pointerId === size.current.pointerId) {
        size.current.pointerId = null;
        setResizing(false);
        const rect = dockRef.current!.getBoundingClientRect();
        writeStored(SIZE_KEY, { w: rect.width, h: rect.height });
      }
    };
    window.addEventListener("resize", () => { const rect = dockRef.current!.getBoundingClientRect(); place(rect.left, rect.top); }, { signal: events.signal });
    window.addEventListener("pointermove", movePointer, { signal: events.signal });
    window.addEventListener("pointerup", endPointer, { signal: events.signal });
    window.addEventListener("pointercancel", endPointer, { signal: events.signal });
    return () => events.abort();
  }, []);

  return {
    resizing,
    wasDragged: () => drag.current.moved,
    headPointerDown: (event: ReactPointerEvent<HTMLElement>): void => {
      const interactive = event.target instanceof Element ? event.target.closest("button:not([data-drag-through]), input, textarea, select, a") : null;
      if (interactive !== null && interactive !== event.currentTarget) return;
      const rect = dockRef.current!.getBoundingClientRect();
      drag.current = { pointerId: event.pointerId, moved: false, startX: event.clientX, startY: event.clientY, offsetX: event.clientX - rect.left, offsetY: event.clientY - rect.top };
      event.preventDefault();
    },
    gripPointerDown: (event: ReactPointerEvent<HTMLElement>): void => {
      const rect = dockRef.current!.getBoundingClientRect();
      setDockPosition(dockRef.current!, rect.left, rect.top);
      size.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, startWidth: rect.width, startHeight: rect.height };
      event.currentTarget.setPointerCapture(event.pointerId);
      setResizing(true);
      event.preventDefault();
    },
    applyCollapsed: (collapsed: boolean): void => {
      persistent.current = !collapsed;
      const dock = dockRef.current!;
      if (collapsed) { clearDockPosition(dock); dock.style.width = ""; dock.style.height = ""; return; }
      const savedPos = readStored(POS_KEY);
      if (typeof savedPos?.x === "number" && typeof savedPos.y === "number") place(savedPos.x, savedPos.y);
      const savedSize = readStored(SIZE_KEY);
      if (typeof savedSize?.w === "number" && typeof savedSize.h === "number") applySize(savedSize.w, savedSize.h);
    },
  };
}
