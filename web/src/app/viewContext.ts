import { matchPath, useLocation } from "react-router-dom";

export type Section = "mods" | "tasks" | "chat";

export interface ViewContext {
  readonly view: "home" | "board";
  readonly section: Section;
  readonly mod: string | null;
  readonly board: string | null;
  readonly item: number | null;
  readonly question: string | null;
}

export function useViewContext(): ViewContext {
  const { pathname, search } = useLocation();
  const params = new URLSearchParams(search);
  const board = matchPath("/board/:mod/:id", pathname);
  if (board) {
    const item = params.get("item");
    return {
      view: "board", section: "mods", mod: board.params.mod ?? null, board: board.params.id ?? null,
      item: item === null ? null : Number(item), question: params.get("q"),
    };
  }
  const section = (matchPath("/section/:section", pathname)?.params.section ?? "mods") as Section;
  return { view: "home", section, mod: params.get("mod"), board: null, item: null, question: null };
}
