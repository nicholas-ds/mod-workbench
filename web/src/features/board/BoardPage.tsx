import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useBoard } from "../../api/queries";
import { useNoticeStore } from "../../app/notice";
import { NotePinner } from "./NotePinner";
import { QuestionsPanel } from "./QuestionsPanel";
import { Whiteboard } from "./Whiteboard";

export function BoardPage(): JSX.Element | null {
  const { mod = "", id = "" } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const showNotice = useNoticeStore((store) => store.showNotice);
  const board = useBoard(mod, id);
  const [hoveredItem, setHoveredItem] = useState<string | null>(null);
  useEffect(() => { showNotice(board.isError ? String(board.error) : ""); },
    [board.isError, board.error, showNotice]);
  const selected = Number(params.get("item")) || 0;
  const onSelect = (index: number): void =>
    setParams((prev) => { prev.set("item", String(index)); return prev; }, { replace: true });
  if (!board.data) return null;
  const data = board.data;
  return (
    <section className="board">
      <header className="board-bar">
        <button type="button" className="clay-button clay-quiet board-back"
          onClick={() => navigate("/section/mods")}>Back to boards</button>
        <b className="board-title">{data.title}</b>
        <span className="board-chip">{data.raised_by}</span>
        {data.tags.map((tag) => <span key={tag} className="board-chip">{tag}</span>)}
        {data.stale ? <span className="board-chip">{`stale: ${data.stale}`}</span> : null}
      </header>
      <div className="board-split">
        <section className="clay on-teal board-whiteboard">
          <h3 className="panel-title">whiteboard</h3>
          <Whiteboard mod={mod} board={data} selected={selected} linked={hoveredItem} onSelect={onSelect} />
          <span className="board-hint">
            Click a spot on an item to leave a note. The note becomes a task.
          </span>
        </section>
        <QuestionsPanel mod={mod} board={data} onHoverItem={setHoveredItem} />
      </div>
      <NotePinner mod={mod} id={id} items={data.items} />
    </section>
  );
}
