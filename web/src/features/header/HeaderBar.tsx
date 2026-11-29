import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import * as Popover from "@radix-ui/react-popover";
import { useNavigate } from "react-router-dom";
import { useViewContext } from "../../app/viewContext";
import { WorkingNotices } from "../chat/WorkingNotices";
import { HandoffChip } from "./HandoffChip";
import { LookMenu } from "./LookMenu";
import { VersionsChip } from "./VersionsChip";

const NAV_SECTIONS = [
  { id: "mods", label: "mods and boards" },
  { id: "chat", label: "chat" },
] as const;

export function HeaderBar(): JSX.Element {
  const { section } = useViewContext();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const stageTab = (id: string, label: string): JSX.Element => (
    <button
      key={id}
      type="button"
      className={section === id ? "stage-tab is-selected" : "stage-tab"}
      aria-current={section === id ? "page" : "false"}
      onClick={() => navigate(`/section/${id}`)}
    >
      {label}
    </button>
  );
  return (
    <header className="shell">
      <h1>mod workbench</h1>
      <nav className="top-nav" aria-label="Sections">
        {NAV_SECTIONS.map(({ id, label }) => stageTab(id, label))}
      </nav>
      <WorkingNotices />
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger className="clay-button clay-quiet more-button" type="button">
          more
        </Popover.Trigger>
        <Popover.Portal forceMount>
          <Popover.Content
            forceMount
            onInteractOutside={(event) => {
              if (panelRef.current?.contains(event.detail.originalEvent.target as Node)) event.preventDefault();
            }}
          >
            {/* The panel is portaled out of the popper wrapper so the fixed position in clay.css applies,
                and stays mounted hidden, so LookMenu and the chips keep their own panels open. */}
            {createPortal(
              <div ref={panelRef} className="more-panel clay-small" hidden={!open} onClick={() => setOpen(false)}>
                {stageTab("tasks", "all tasks")}
                <LookMenu />
                <VersionsChip />
                <HandoffChip />
              </div>,
              document.body,
            )}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </header>
  );
}
