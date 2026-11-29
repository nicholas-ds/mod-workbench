import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { HandoffChip } from "./HandoffChip";

const body = {
  rows: [
    { kind: "files", target: "alpha", label: "Alpha", items: ["a.txt", "b.txt"] },
    { kind: "question", target: "beta", label: "Beta", items: ["why?"] },
  ],
  total: 2,
};
const posts: unknown[] = [];

it("renders the total and rows from a mocked fetch and posts the nudge on ask", async () => {
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input) === "/api/handoff") return { ok: true, json: async () => body };
    posts.push(JSON.parse(String(init?.body)));
    return { ok: true, json: async () => ({ nudged: true }) };
  }));
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <HandoffChip />
    </QueryClientProvider>,
  );
  expect(await screen.findByText("handoff 2")).toBeTruthy();
  fireEvent.click(screen.getByText("handoff 2"));
  expect(await screen.findByText("Research handoff")).toBeTruthy();
  expect(screen.getByText("Alpha")).toBeTruthy();
  expect(screen.getByText("2 files not picked up")).toBeTruthy();
  expect(screen.getByText("1 open request")).toBeTruthy();
  fireEvent.click(screen.getByText("Ask Alpha"));
  await waitFor(() => expect(posts).toEqual([{ kind: "files", target: "alpha" }]));
  vi.unstubAllGlobals();
});
