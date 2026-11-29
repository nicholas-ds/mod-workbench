import { cloneElement, isValidElement, useEffect, useRef } from "react";
import type { ReactElement, ReactNode, Ref } from "react";

interface FloatingPanelProps {
  readonly trigger: ReactNode;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly className: string;
  readonly children: ReactNode;
}

export function FloatingPanel(props: FloatingPanelProps): JSX.Element {
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!props.open) return;
    const onPointerDown = (event: PointerEvent): void => {
      const node = event.target as Node;
      if (panelRef.current?.contains(node) || triggerRef.current?.contains(node)) return;
      props.onOpenChange(false);
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== "Escape") return;
      props.onOpenChange(false);
      triggerRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [props.open, props.onOpenChange]);
  const trigger = isValidElement(props.trigger)
    ? cloneElement(props.trigger as ReactElement<{ ref?: Ref<HTMLElement> }>, { ref: triggerRef })
    : props.trigger;
  return (
    <>{trigger}{props.open && <div ref={panelRef} className={props.className}>{props.children}</div>}</>
  );
}
