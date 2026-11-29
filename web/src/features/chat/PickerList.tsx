import { useEffect, useRef } from "react";

export interface PickerRow {
  readonly key: string;
  readonly name: string;
  readonly description: string;
}

export interface PickerListProps {
  readonly rows: readonly PickerRow[];
  readonly open: boolean;
  readonly selected: number;
  onPick(index: number): void;
}

export function PickerList(props: PickerListProps): JSX.Element {
  const listRef = useRef<HTMLUListElement | null>(null);
  useEffect(() => {
    listRef.current?.children[props.selected]?.scrollIntoView({ block: "nearest" });
  }, [props.open, props.rows, props.selected]);
  return (
    <ul className="slash-picker" hidden={!props.open} ref={listRef}>
      {props.rows.map((row, index) => (
        <li
          key={row.key}
          className={index === props.selected ? "slash-row is-selected" : "slash-row"}
          // Keep the textarea focused: the old pickers refocused the input after a click.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => props.onPick(index)}
        >
          <span className="slash-row-name">{row.name}</span>
          <span className="slash-row-description">{row.description}</span>
        </li>
      ))}
    </ul>
  );
}
