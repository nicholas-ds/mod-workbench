import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { ChatPage } from "./ChatPage";
import { uploadChatFile } from "./chatQueries";

const sendChat = vi.fn();

vi.mock("./chatStream", () => ({
  useOpenConversation: () => ({ items: [], running: false, jobsRunning: 0 }),
  sendChat: (key: string, text: string) => sendChat(key, text),
  stopChat: vi.fn(), answerPermission: vi.fn(),
}));

vi.mock("./chatQueries", () => ({
  useOrchestrators: () => ({ data: [{ name: "orch", backend: "sdk" }], isError: false, error: null }),
  useBackends: () => ({ data: [] }),
  useChatThreads: () => ({ data: [
    { name: "orch~1", thread_id: "t1", label: "one", mark: "" }, { name: "orch~2", thread_id: "t2", label: "two", mark: "!" },
  ] }),
  useSessionInfo: () => ({ data: null }),
  useAddThread: () => ({ isPending: false, mutate: vi.fn() }),
  useRemoveThread: () => ({ isPending: false, mutate: vi.fn() }),
  useSetBackend: () => ({ mutate: vi.fn() }),
  useResumeSession: () => ({ mutate: vi.fn() }),
  useSavedSessions: () => ({ data: [] }),
  useSlashCommands: () => ({ data: [] }),
  uploadChatFile: vi.fn(),
}));

vi.mock("../../api/queries", () => ({
  useAgents: () => ({ data: [] }), useMods: () => ({ data: { rows: [] } }),
}));

const Url = (): JSX.Element => {
  const { pathname, search } = useLocation();
  return <p data-testid="url">{pathname + search}</p>;
};

const renderPage = (): ReturnType<typeof render> => {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/section/chat"]}><ChatPage /><Url /></MemoryRouter>
    </QueryClientProvider>,
  );
};
afterEach(() => { cleanup(); localStorage.clear(); });

it("renders the thread tabs of the selected orchestrator", async () => {
  renderPage();
  expect(await screen.findByText("main")).toBeTruthy();
  expect(screen.getByText("one")).toBeTruthy();
  expect(screen.getByText("two")).toBeTruthy();
});

it("clicking a tab writes the thread into the URL", async () => {
  renderPage();
  fireEvent.click(await screen.findByText("one"));
  const params = new URLSearchParams(screen.getByTestId("url").textContent?.split("?")[1] ?? "");
  expect(params.get("o")).toBe("orch");
  expect(params.get("t")).toBe("orch~1");
});

it("Enter in the form sends the typed text", async () => {
  renderPage();
  const input = await screen.findByRole("textbox");
  fireEvent.change(input, { target: { value: "hi" } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(sendChat).toHaveBeenCalledWith("orch", "hi");
});

it("keeps the stop button in the DOM, disabled while idle", async () => {
  renderPage();
  const stop = await screen.findByRole("button", { name: "stop" }) as HTMLButtonElement;
  expect(stop.disabled).toBe(true);
});

it("marks the chat holder while a drag hovers it", async () => {
  const { container } = renderPage();
  await screen.findByRole("textbox");
  const holder = container.querySelector(".chat-holder") as HTMLElement;
  fireEvent.dragOver(holder);
  expect(holder.className).toContain("is-dropping");
  fireEvent.dragLeave(holder);
  expect(holder.className).not.toContain("is-dropping");
});

it("dropping files on the holder uploads and appends the paths to the input", async () => {
  vi.mocked(uploadChatFile).mockResolvedValue("dropped.png");
  const { container } = renderPage();
  await screen.findByRole("textbox");
  const holder = container.querySelector(".chat-holder") as HTMLElement;
  fireEvent.drop(holder, { dataTransfer: { files: [new File(["x"], "d.png", { type: "image/png" })] } });
  expect(await screen.findByDisplayValue("dropped.png")).toBeTruthy();
});
