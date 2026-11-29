import { useViewContext } from "../../app/viewContext";

export function DockChips(): JSX.Element {
  const view = useViewContext();
  const fields: readonly (readonly [string, string | number | null])[] = [
    ["view", view.view], ["mod", view.mod], ["board", view.board], ["item", view.item], ["question", view.question],
  ];
  return (
    <div className="dock-chips">
      {fields.filter(([, value]) => value !== null).map(([field, value]) => (
        <span className="dock-chip" key={field}>{`${field}: ${value}`}</span>
      ))}
    </div>
  );
}
