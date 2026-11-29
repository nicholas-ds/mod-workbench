import { ReactNode, useEffect, useRef } from "react";
import { UploadAttach } from "../chat/useUploadAttach";
import { useDockStore } from "./dockStore";
import { useDockDrag } from "./useDockDrag";
import { useDockGravity } from "./useDockGravity";

export interface DockFrameProps {
  readonly headExtra: ReactNode;
  readonly tail?: ReactNode;
  readonly children: ReactNode;
  readonly dropping: boolean;
  readonly dropHandlers: UploadAttach["dropHandlers"];
}

export function DockFrame(props: DockFrameProps): JSX.Element {
  const collapsed = useDockStore((state) => state.collapsed), setCollapsed = useDockStore((state) => state.setCollapsed);
  const dockRef = useRef<HTMLDivElement | null>(null);
  const drag = useDockDrag(dockRef), gravity = useDockGravity(dockRef);
  useEffect(() => { drag.applyCollapsed(collapsed); gravity.applyCollapsed(collapsed); }, [collapsed]);
  return (
    <div ref={dockRef} className={`message-dock theme-classic${collapsed ? " is-collapsed" : ""}${props.dropping ? " is-dropping" : ""}`} {...props.dropHandlers}>
      <div className="dock-head" onPointerDown={drag.headPointerDown}>
        <span className="drag-pips"><i /><i /><i /></span>
        <button type="button" className="dock-toggle panel-title" data-drag-through="" aria-expanded={collapsed ? "false" : "true"}
          onClick={() => { if (!drag.wasDragged()) setCollapsed(!collapsed); }}>
          {collapsed ? "message" : "message  ▾ hide"}
        </button>
        {props.headExtra}
      </div>
      {props.children}
      {props.tail}
      <div className={`dock-grip${drag.resizing ? " is-resizing" : ""}`} title="Drag to resize" onPointerDown={drag.gripPointerDown} />
    </div>
  );
}
