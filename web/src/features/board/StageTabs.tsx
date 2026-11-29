import { BoardItem } from "../../api/queries";

export interface StageTabsProps {
  readonly items: readonly BoardItem[];
  readonly selected: number;
  readonly linked: string | null;
  readonly onSelect: (index: number) => void;
}

export function StageTabs(props: StageTabsProps): JSX.Element {
  return (
    <div className="stage-tabs">
      {props.items.map((item, index) => (
        <button
          key={item.file}
          type="button"
          className={"stage-tab" + (index === props.selected ? " is-selected" : "") + (props.linked === item.file ? " is-linked" : "")}
          data-file={item.file}
          onClick={() => props.onSelect(index)}
        >
          {item.caption || item.file}
        </button>
      ))}
    </div>
  );
}
