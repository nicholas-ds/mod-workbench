import { useNavigate, useSearchParams } from "react-router-dom";
import { ModRow, useLoops, useMods } from "../../api/queries";
import { readActivity } from "../../shared/activity";
import { LoopPill } from "./LoopPill";
import { WakeButton } from "./WakeButton";

export function Rail(): JSX.Element {
  const { data } = useMods();
  const [params] = useSearchParams();
  return (
    <nav className="clay on-verdigris rail">
      <div className="rail-head"><b className="panel-title">mods</b><WakeButton /></div>
      {(data?.rows ?? []).map((row) => row.error ? <RailError key={row.name} repo={row.repo} /> : <RailItem key={row.name} row={row} selected={params.get("mod") === row.name} />)}
    </nav>
  );
}

function RailError(props: { readonly repo: string }): JSX.Element {
  return <span>{props.repo}</span>;
}

function RailItem(props: { readonly row: ModRow; readonly selected: boolean }): JSX.Element {
  const navigate = useNavigate();
  const { data: loops } = useLoops(props.row.name);
  const activity = readActivity(props.row);
  const toggle = () => navigate(props.selected ? "/section/mods" : `/section/mods?mod=${encodeURIComponent(props.row.name)}`);
  return (
    <span className={props.selected ? "is-selected" : undefined} onClick={toggle}>
      <i className="rail-title">
        <i className={activity.state === "idle" ? "rail-dot" : `rail-dot is-${activity.state}`} title={activity.tooltip} />
        {props.row.name}
      </i>
      <em className="count">{props.row.open_boards}</em>
      {activity.task && <small className="rail-task">{activity.task}</small>}
      {activity.fine && <small className="rail-fine">{activity.fine}</small>}
      {loops && loops.length > 0 && <LoopPill mod={props.row.name} loops={loops} />}
    </span>
  );
}
