import { useViewContext } from "../../app/viewContext";

// One chip with the board context that a message from this page carries.
export function DockContext(): JSX.Element | null {
  const { board, item, question } = useViewContext();
  if (board === null) return null;
  const parts = [board, item === null ? null : `item ${item}`, question];
  return <span className="dock-chip dock-context">{parts.filter((part) => part !== null).join(" · ")}</span>;
}
