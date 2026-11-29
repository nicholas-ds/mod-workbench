// Keyboard to action for one question: 1, 2, 3 pick an option, Enter takes the default, s skips.
import { Question, QuestionOption } from "../../api/queries";

export type AnswerKey = "1" | "2" | "3" | "Enter" | "s";

export const ANSWER_KEYS: readonly AnswerKey[] = ["1", "2", "3", "Enter", "s"];

export function optionForKey(question: Question, key: string): QuestionOption | null {
  const slot = ["1", "2", "3"].indexOf(key);
  return slot === -1 ? null : question.options[slot] ?? null;
}

export function takesDefault(question: Question): boolean {
  return Boolean(question.default) || (question.type === "yes" && Boolean(question.suggestion));
}
