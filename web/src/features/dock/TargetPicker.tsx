// Drop-down that picks the target the dock messages, replacing the unstyleable native select.
import { useState } from "react";
import * as Menu from "@radix-ui/react-dropdown-menu";

export interface TargetPickerProps {
  readonly labels: readonly string[];
  readonly value: string;
  onPick(label: string): void;
}

export function TargetPicker(props: TargetPickerProps): JSX.Element {
  const [open, setOpen] = useState(false);
  return (
    <Menu.Root open={open} onOpenChange={setOpen}>
      <Menu.Trigger type="button" className="dock-target clay-button clay-quiet" aria-label="Send to">
        to: {props.value} ▾
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className="target-menu clay-small" align="start" sideOffset={8}>
          {props.labels.map((label) => (
            <Menu.Item key={label} className="target-option clay-button"
              aria-pressed={label === props.value ? "true" : "false"} onSelect={() => props.onPick(label)}>
              {label}
            </Menu.Item>
          ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
