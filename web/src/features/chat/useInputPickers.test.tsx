import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { beforeAll, expect, it, vi } from "vitest";
import { useInputPickers } from "./useInputPickers";

vi.mock("./chatStream", () => ({ forgetConversation: vi.fn(), reloadConversation: vi.fn() }));
vi.mock("./transcriptStore", () => ({
  useTranscriptStore: { getState: () => ({ conversations: {}, add: vi.fn() }) },
}));

beforeAll(() => {
  window.HTMLElement.prototype.scrollIntoView = () => {};
});

const Harness = (): JSX.Element => {
  const [text, setText] = useState("/");
  const [handled, setHandled] = useState(false);
  const pickers = useInputPickers({ chatKey: "glm", text, setText });
  return (
    <div>
      {pickers.lists}
      <span>{handled ? "handled" : "free"}</span>
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        onFocus={pickers.onFocus}
        onKeyDown={(event) => setHandled(pickers.onKeyDown(event))}
      />
    </div>
  );
};

it("filters slash commands and inserts the picked one", async () => {
  const commands = [
    { name: "compact", description: "Compact the context" },
    { name: "review", description: "Review the diff" },
    { name: "resume", description: "Resume a saved session" },
    { name: "zip", description: "Says hello" },
  ];
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ commands }) })));
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <Harness />
    </QueryClientProvider>,
  );
  const input = screen.getByRole("textbox") as HTMLTextAreaElement;
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: "/re" } });
  expect(await screen.findByText("/review")).toBeTruthy();
  expect(screen.getByText("/resume")).toBeTruthy();
  expect(screen.queryByText("/compact")).toBeNull();
  expect(screen.queryByText("/zip")).toBeNull();
  fireEvent.keyDown(input, { key: "ArrowDown" });
  fireEvent.keyDown(input, { key: "Enter" });
  await waitFor(() => expect(input.value).toBe("/review "));
  expect(screen.getByText("handled")).toBeTruthy();
  vi.unstubAllGlobals();
});
