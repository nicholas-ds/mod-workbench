// After a bare home-page load, open the board that holds the next open question.
import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { boardUrl, getJson, modUrl } from "../../api/http";
import { queryKeys } from "../../api/keys";
import { Board, BoardsBody, useMods } from "../../api/queries";

const HAD_HASH = window.location.hash !== "";

function isOpen(board: Board): boolean {
  if (board.permanent || board.questions.length === 0) return false;
  const answered = new Set(board.answers.map((answer) => answer.question_id));
  return board.questions.some((question) => !answered.has(question.id));
}

export function useNextQuestionRedirect(): void {
  const navigate = useNavigate();
  const client = useQueryClient();
  const mods = useMods();
  const started = useRef(false);

  useEffect(() => {
    const data = mods.data;
    if (HAD_HASH || started.current || data === undefined) return;
    started.current = true;
    void (async () => {
      const lists = await Promise.all(data.rows.filter((row) => !row.error).map(async (mod) =>
        (await client.fetchQuery<BoardsBody>({ queryKey: queryKeys.boards(mod.name, "open"),
          queryFn: () => getJson<BoardsBody>(`${modUrl(mod.name)}/boards?state=open`) }))
          .table.rows.filter((row) => !row.error).map((row) => ({ mod: mod.name, ...row }))));
      const queue = lists.flat().sort((a, b) => a.blocking !== b.blocking ? (a.blocking ? -1 : 1)
        : a.created < b.created ? -1 : a.created > b.created ? 1 : 0);
      for (const row of queue) {
        const board = await client.fetchQuery<Board>({ queryKey: queryKeys.board(row.mod, row.id), queryFn: () => getJson<Board>(boardUrl(row.mod, row.id)) });
        if (!isOpen(board)) continue;
        // HashRouter keeps the route in the hash, so this reads the live location at result time.
        if (window.location.hash === "#/section/mods") {
          navigate(`/board/${row.mod}/${row.id}`, { replace: true });
        }
        return;
      }
    })().catch(() => {});
  }, [mods.data, client, navigate]);
}
