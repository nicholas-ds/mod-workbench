// The questions panel: one card per question, posted answers, and the lifecycle button.
import { Fragment } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { boardUrl, sendJson } from "../../api/http";
import { queryKeys } from "../../api/keys";
import { Board } from "../../api/queries";
import { FlashKind, useNoticeStore } from "../../app/notice";
import { AnswerBody, QuestionCard } from "./QuestionCard";

const LEGEND: readonly (readonly [string, string | null])[] =
  [["1", null], ["2", null], ["3", "pick"], ["Enter", "default"], ["S", "skip"]];

type LifecycleCall = "close" | "reopen" | "send";

function flashOutcome(call: LifecycleCall, notified: boolean, show: (text: string, kind: FlashKind) => void): void {
  if (call === "send") {
    show(notified ? "Answers sent. The board stays open." : "Answers saved. No pane is registered for this board.", "ok");
  } else if (call === "close") {
    show(notified ? "Answers sent and board closed. The agent was told."
      : "Board closed, but the agent was not told. No pane is registered for it.", notified ? "ok" : "failed");
  } else {
    show(notified ? "Board reopened. The agent was told."
      : "Board reopened, but the agent was not told. No pane is registered for it.", notified ? "ok" : "failed");
  }
}

export function QuestionsPanel({ mod, board, onHoverItem }:
  { readonly mod: string; readonly board: Board; readonly onHoverItem: (file: string | null) => void; }): JSX.Element | null {
  const showFlash = useNoticeStore((state) => state.showFlash);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const done = board.state === "done";
  const refresh = (extra: readonly (readonly string[])[] = []) => {
    for (const key of [queryKeys.board(mod, board.id), ...extra]) void queryClient.invalidateQueries({ queryKey: key });
  };
  const fail = (error: Error) => showFlash(`Not saved: ${error.message}`, "failed");

  const postAnswer = useMutation({
    mutationFn: (body: AnswerBody) => sendJson("POST", `${boardUrl(mod, board.id)}/answers`, body),
    onSuccess: () => { refresh(); showFlash("Answer saved.", "ok"); },
    onError: fail,
  });

  const lifecycle = useMutation({
    mutationFn: (call: LifecycleCall) => sendJson<{ notified?: boolean }>("POST", `${boardUrl(mod, board.id)}/${call}`),
    onSuccess: (result, call) => {
      refresh([["boards", mod], queryKeys.mods()]);
      flashOutcome(call, Boolean(result.notified), showFlash);
      if (call === "close") navigate("/section/mods");
    },
    onError: fail,
  });

  const asked = params.get("q");
  const current = board.questions.some((question) => question.id === asked) ? asked : board.questions[0]?.id ?? null;
  const setQuestion = (id: string) => setParams((prev) => { prev.set("q", id); return prev; }, { replace: true });
  const advance = (id: string) => {
    const next = board.questions[board.questions.findIndex((question) => question.id === id) + 1];
    if (next) setQuestion(next.id);
  };

  return (
    <aside className="clay on-sienna questions-panel" tabIndex={-1}>
      <h3 className="panel-title">Questions</h3>
      {board.questions.map((question) => (
        <QuestionCard key={question.id} question={question}
          answer={board.answers.find((entry) => entry.question_id === question.id) ?? {}}
          done={done} current={question.id === current} busy={postAnswer.isPending}
          onPost={(body) => postAnswer.mutate(body)}
          onHoverItem={onHoverItem}
          onSkip={() => advance(question.id)} onActivate={() => setQuestion(question.id)} />
      ))}
      {board.resolved.map((item) => (
        <article key={item.id} className="question question-resolved">
          <span className="tag">{`Confirmed ${item.date}`}</span>
          <b>{item.prompt}</b>
          <span>{item.note}</span>
        </article>
      ))}
      <p>{LEGEND.map(([cap, label]) => (
        <Fragment key={cap}>
          <span className="clay-key">{cap}</span>
          {label ? <span>{label}</span> : null}
        </Fragment>
      ))}</p>
      <div className="row">
        <button type="button" className="clay-button clay-action"
          title={board.permanent ? "Permanent board: sends answers and stays open" : undefined}
          disabled={lifecycle.isPending}
          onClick={() => lifecycle.mutate(board.permanent ? "send" : done ? "reopen" : "close")}>
          {done ? "Change my mind" : "Send answers"}
        </button>
      </div>
      <p className="status-line" />
    </aside>
  );
}
