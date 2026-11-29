import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { Board, Question } from "../../api/queries";
import { ANSWER_KEYS } from "./answerKeys";
import { QuestionsPanel } from "./QuestionsPanel";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const ask = (id: string, type: Question["type"], extra: Partial<Question>): Question =>
  ({ id, type, prompt: `P-${id}`, options: [], default: null, suggestion: null, blocking: false, affects: [], ...extra });

const board = (questions: Question[], answers: Board["answers"]): Board =>
  ({ id: "b1", title: "T", raised_by: "a", created: "c", tags: [], state: "open", permanent: false, stale: null,
     body: "", items: [], questions, resolved: [], answers });

const view = (b: Board) => render(
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter><QuestionsPanel mod="m" board={b} onHoverItem={() => {}} /></MemoryRouter>
  </QueryClientProvider>);

it("binds the answer keys", () => {
  expect(ANSWER_KEYS).toEqual(["1", "2", "3", "Enter", "s"]);
});

it("renders choice, yes and text questions", () => {
  const questions = [
    ask("q1", "choice", { options: [{ id: "a", label: "Alpha", item: null }, { id: "b", label: "Beta", item: null }] }),
    ask("q2", "yes", { suggestion: "keep it" }),
    ask("q3", "text", {}),
  ];
  view(board(questions, []));
  expect(screen.getByText("Alpha")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Yes" })).toBeTruthy();
  expect(screen.getByText("My suggestion: keep it")).toBeTruthy();
  expect(screen.getByPlaceholderText("Write your answer")).toBeTruthy();
  expect(screen.getAllByPlaceholderText("Comment (optional)")).toHaveLength(3);
});

it("keeps typed text across a refresh with a new board object", () => {
  const client = new QueryClient();
  const ui = (b: Board) => (
    <QueryClientProvider client={client}><MemoryRouter><QuestionsPanel mod="m" board={b} onHoverItem={() => {}} /></MemoryRouter></QueryClientProvider>
  );
  const shown = render(ui(board([ask("q3", "text", {})], [])));
  fireEvent.change(screen.getByPlaceholderText("Write your answer"), { target: { value: "typed" } });
  shown.rerender(ui(board([ask("q3", "text", {})], [{ question_id: "q3", text: "from the server" }])));
  expect((screen.getByPlaceholderText("Write your answer") as HTMLInputElement).value).toBe("typed");
});

it("posts one answer and disables the buttons during the call", async () => {
  const pending: Array<(value: Response) => void> = [];
  const posts: Array<{ url: string; body: unknown }> = [];
  const fetchMock = vi.fn((url: RequestInfo | URL, init?: RequestInit) => {
    posts.push({ url: String(url), body: JSON.parse(String(init?.body)) });
    return new Promise<Response>((resolve) => { pending.push(resolve); });
  });
  vi.stubGlobal("fetch", fetchMock);
  view(board([ask("q1", "choice", { options: [{ id: "a", label: "Alpha", item: null }] })], []));
  fireEvent.click(screen.getByText("Alpha"));
  await waitFor(() => expect(fetchMock.mock.calls).toHaveLength(1));
  expect(posts).toEqual([{ url: "/api/mods/m/boards/b1/answers", body: { question_id: "q1", picked: "a", text: null, comment: null } }]);
  expect((screen.getByText("Alpha").closest("button") as HTMLButtonElement).disabled).toBe(true);
  pending[0](new Response("{}", { status: 200 }));
  await waitFor(() => expect((screen.getByText("Alpha").closest("button") as HTMLButtonElement).disabled).toBe(false));
  expect(posts).toHaveLength(1);
});
