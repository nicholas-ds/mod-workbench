// One question card: prompt, answer controls for its type, and a comment field.
import { useRef, useState } from "react";
import { useHotkeys } from "react-hotkeys-hook";
import { Question } from "../../api/queries";
import { optionForKey, takesDefault } from "./answerKeys";

export interface AnswerBody {
  readonly question_id: string;
  readonly picked: string | null;
  readonly text: string | null;
  readonly comment: string | null;
}

export interface QuestionCardProps {
  readonly question: Question;
  readonly answer: Readonly<Record<string, unknown>>;
  readonly done: boolean;
  readonly current: boolean;
  readonly busy: boolean;
  readonly onPost: (body: AnswerBody) => void;
  readonly onHoverItem: (file: string | null) => void;
  readonly onSkip: () => void;
  readonly onActivate: () => void;
}

const answerText = (value: unknown): string => (typeof value === "string" ? value : "");
const cleanText = (value: string): string | null => (value === "" ? null : value);

interface FieldProps {
  readonly placeholder: string;
  readonly value: string;
  readonly readOnly: boolean;
  readonly onDraft: (value: string) => void;
  readonly onCommit: () => void;
}

// The draft is local, so a board refresh never resets a field the user types in.
function Field({ placeholder, value, readOnly, onDraft, onCommit }: FieldProps): JSX.Element {
  const dirty = useRef(false);
  return (
    <input className="clay-field" type="text" placeholder={placeholder} value={value} readOnly={readOnly}
      onChange={(event) => { dirty.current = true; onDraft(event.target.value); }}
      onBlur={() => { if (!dirty.current) return; dirty.current = false; onCommit(); }} />
  );
}

export function QuestionCard({ question, answer, done, current, busy, onPost, onHoverItem, onSkip, onActivate }: QuestionCardProps): JSX.Element {
  const [picked, setPicked] = useState<string | null>(() => answerText(answer.picked) || null);
  const [text, setText] = useState<string>(() => answerText(answer.text));
  const [comment, setComment] = useState<string>(() => answerText(answer.comment));
  const post = () => onPost({ question_id: question.id, picked, text: cleanText(text), comment: cleanText(comment) });
  const pick = (id: string) => {
    setPicked(id);
    onPost({ question_id: question.id, picked: id, text: cleanText(text), comment: cleanText(comment) });
  };
  const takeDefault = () => {
    if (question.type === "yes") {
      onPost({ question_id: question.id, picked, text: cleanText(question.suggestion ?? ""), comment: cleanText(comment) });
    } else if (question.default) pick(question.default);
  };
  const act = (key: string): boolean => {
    const option = optionForKey(question, key);
    if (option) { pick(option.id); return true; }
    if (key === "Enter" && takesDefault(question)) { takeDefault(); return true; }
    if (key === "s") {
      if (!picked && !text) onPost({ question_id: question.id, picked: null, text: null, comment: cleanText(comment) });
      onSkip();
      return true;
    }
    return false;
  };
  const isYes = Boolean(question.suggestion) && text === question.suggestion;
  const locked = busy || done;
  // Keys act only on the current question; the hotkey library already ignores presses in form fields.
  useHotkeys("1,2,3,Enter,s", (event) => { if (act(event.key === "S" ? "s" : event.key)) event.preventDefault(); },
    { enabled: current && !busy && !done });
  return (
    <article className="question" data-question={question.id} onClick={onActivate}>
      <b>{question.prompt}</b>
      {question.type === "yes" ? <span>{`My suggestion: ${question.suggestion ?? ""}`}</span> : null}
      <div className="stack">
        {question.type === "choice" ? question.options.map((option, index) => (
          <button key={option.id} type="button" disabled={locked}
            className={`opt${option.id === question.default ? " is-default" : ""}${picked === option.id ? " is-chosen" : ""}`}
            onClick={() => pick(option.id)}
            onMouseEnter={() => onHoverItem(option.item)} onMouseLeave={() => onHoverItem(null)}>
            <span className="opt-label"><span className="clay-key">{index + 1}</span><span>{option.label}</span></span>
            {option.id === question.default ? <i className="opt-flag">default</i> : null}
          </button>
        )) : null}
        {question.type === "yes" ? (
          <div className="row">
            <button type="button" className="clay-button clay-action" aria-pressed={isYes ? "true" : "false"}
              disabled={locked} onClick={takeDefault}>Yes</button>
            <Field placeholder="Different answer" value={text} readOnly={done} onDraft={setText} onCommit={post} />
          </div>
        ) : null}
        {question.type === "text" ? (
          <Field placeholder="Write your answer" value={text} readOnly={done} onDraft={setText} onCommit={post} />
        ) : null}
      </div>
      <Field placeholder="Comment (optional)" value={comment} readOnly={done} onDraft={setComment} onCommit={post} />
    </article>
  );
}
