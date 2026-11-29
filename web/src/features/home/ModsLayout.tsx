import { Outlet } from "react-router-dom";
import { Rail } from "./Rail";

export function ModsLayout(): JSX.Element {
  return (
    <div className="layout">
      <Rail />
      <section className="main"><Outlet /></section>
    </div>
  );
}
