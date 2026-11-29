import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { Composer, ComposerOptions, useComposer } from "./useComposer";

vi.mock("./chatStream", () => ({ forgetConversation: vi.fn(), reloadConversation: vi.fn() }));
vi.mock("./transcriptStore", () => ({
  useTranscriptStore: { getState: () => ({ conversations: {}, add: vi.fn() }) },
}));

interface ApiRef {
  current: Composer | null;
}

function Harness(props: { readonly options: ComposerOptions; readonly api: ApiRef }): JSX.Element {
  const composer = useComposer(props.options);
  props.api.current = composer;
  return (
    <textarea value={composer.text} onChange={(event) => composer.setText(event.target.value)}
      onPaste={composer.attach.onPaste} onFocus={composer.pickers.onFocus} onKeyDown={composer.onKeyDown} />
  );
}

function mount(options: ComposerOptions): ApiRef {
  const api: ApiRef = { current: null };
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <Harness options={options} api={api} />
    </QueryClientProvider>,
  );
  return api;
}

it("send passes the text and clears it", () => {
  const onSend = vi.fn();
  const api = mount({ chatKey: "a", running: false, onSend });
  act(() => api.current?.setText("hi"));
  act(() => api.current?.send());
  expect(onSend).toHaveBeenCalledWith("hi");
  expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe("");
});

it("send does nothing while running", () => {
  const onSend = vi.fn();
  const api = mount({ chatKey: "a", running: true, onSend });
  act(() => api.current?.setText("hi"));
  act(() => api.current?.send());
  expect(onSend).not.toHaveBeenCalled();
});
