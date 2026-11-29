import { useEffect, useRef, useState } from "react";
import { Board } from "../../api/queries";
import { ItemView } from "./ItemView";
import { StageTabs } from "./StageTabs";

export interface WhiteboardProps {
  readonly mod: string;
  readonly board: Board;
  readonly selected: number;
  readonly linked: string | null;
  readonly onSelect: (index: number) => void;
}

export function Whiteboard(props: WhiteboardProps): JSX.Element {
  const items = props.board.items;
  const count = items.length;
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [scrolling, setScrolling] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const hasHtml = items.some((item) => item.kind === "html" || item.kind === "svg");
  const index = count === 0 ? 0 : Math.min(Math.max(props.selected, 0), count - 1);
  // A hovered question option with an item mounts that item while hovered, like the old _link.
  const linked = props.linked ? items.findIndex((item) => item.file === props.linked) : -1;
  const item = linked >= 0 ? items[linked] : count === 0 ? null : items[index];

  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement === stageRef.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  useEffect(() => {
    if (count < 2) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (event.target instanceof Element && event.target.closest("input, textarea, select")) return;
      const next = index + (event.key === "ArrowLeft" ? -1 : 1);
      if (next < 0 || next >= count) return;
      event.preventDefault();
      props.onSelect(next);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [count, index, props.onSelect]);

  const toggleFullscreen = (): void => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else stageRef.current?.requestFullscreen().catch(() => {});
  };

  return (
    <div className={hasHtml && scrolling ? "stage is-scrolling" : "stage"} ref={stageRef}>
      <div className="stage-tools">
        {hasHtml ? (
          <button
            type="button"
            className="clay-button stage-notes"
            aria-pressed={scrolling ? "false" : "true"}
            onClick={() => setScrolling((value) => !value)}
          >
            {scrolling ? "add notes" : "scroll page"}
          </button>
        ) : null}
        <button type="button" className="clay-button stage-expand" onClick={toggleFullscreen}>
          {fullscreen ? "exit full screen" : "full screen"}
        </button>
      </div>
      {item ? <ItemView key={item.file} item={item} linked={item.file === props.linked} /> : null}
      {count > 1 ? (
        <div className="stage-pager">
          <button
            type="button"
            className="clay-button pager-prev"
            disabled={index <= 0}
            onClick={() => props.onSelect(index - 1)}
          >
            prev
          </button>
          <span className="pager-count">{`${index + 1} / ${count}`}</span>
          <button
            type="button"
            className="clay-button pager-next"
            disabled={index >= count - 1}
            onClick={() => props.onSelect(index + 1)}
          >
            next
          </button>
        </div>
      ) : null}
      {count > 1 ? <StageTabs items={items} selected={index} linked={props.linked} onSelect={props.onSelect} /> : null}
    </div>
  );
}
