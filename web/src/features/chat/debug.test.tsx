import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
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

let marks: string[] = [];

const Harness = (): JSX.Element => {
  const [text, setText] = useState("/");
  const [handled, setHandled] = useState(false);
  const pickers = useInputPickers({ chatKey: "glm", text, setText });
  marks.push(`render text=${JSON.stringify(text)} handled=${handled} sel=${(pickers.lists as any).props.children[0].props.selected}`);
  return (
    <div>
      {pickers.lists}
      <span>{handled ? "handled" : "free"}</span>
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        onFocus={pickers.onFocus}
        onKeyDown={(event) => {
          const props = (pickers.lists as any).props.children[0].props;
          marks.push(`key=${event.key} closureSel=${props.selected} closureRows=${props.rows.map((r: { key: string }) => r.key).join(",")}`);
          setHandled(pickers.onKeyDown(event));
        }}
      />
    </div>
  );
};

it("debug", async () => {
  const commands = [
    { name: "review", description: "Review the diff" },
    { name: "resume", description: "Resume a saved session" },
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
  await screen.findByText("/review");
  marks.push("--- after data ---");
  fireEvent.keyDown(input, { key: "ArrowDown" });
  marks.push("--- after arrow ---");
  fireEvent.keyDown(input, { key: "Enter" });
  marks.push("--- after enter ---");
  const lis = document.querySelectorAll("li.slash-row");
  marks.push(`rows=${lis.length} selected1=${lis[1]?.className} value=${JSON.stringify(input.value)}`);
  console.log(marks.join("\n"));
  expect(true).toBe(true);
  vi.unstubAllGlobals();
});
