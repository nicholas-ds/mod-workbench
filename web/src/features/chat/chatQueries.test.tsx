import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { useEffect } from "react";
import { expect, it, vi } from "vitest";
import { useOrchestrators, useRemoveThread } from "./chatQueries";

const spies = vi.hoisted(() => ({ forget: vi.fn(), drop: vi.fn() }));
vi.mock("./chatStream", () => ({ forgetConversation: spies.forget, reloadConversation: vi.fn() }));
vi.mock("./transcriptStore", () => ({ useTranscriptStore: { getState: () => ({ drop: spies.drop }) } }));

const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const Probe = (props: { readonly use: () => unknown }) => {
  const { data } = props.use() as { data?: unknown };
  return <div>{data === undefined ? "loading" : JSON.stringify(data)}</div>;
};

it("maps the orchestrators response", async () => {
  const orchestrators = [{ name: "claude", backend: "claude" }];
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ orchestrators }) })));
  render(
    <QueryClientProvider client={client()}>
      <Probe use={useOrchestrators} />
    </QueryClientProvider>,
  );
  expect(await screen.findByText(JSON.stringify(orchestrators))).toBeTruthy();
  vi.unstubAllGlobals();
});

it("deletes a thread by its id and drops the conversation", async () => {
  const calls: string[] = [];
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push(`${String(init?.method)} ${String(input)}`);
    return { ok: true, json: async () => ({ ok: true }) };
  }));
  const Bind = () => {
    const remove = useRemoveThread("glm");
    useEffect(() => {
      remove.mutate({ name: "glm~t1", thread_id: "t1", label: "t1", mark: "" });
    }, []);
    return null;
  };
  render(
    <QueryClientProvider client={client()}>
      <Bind />
    </QueryClientProvider>,
  );
  await waitFor(() => expect(calls).toEqual(["DELETE /api/chat/glm/threads/t1"]));
  expect(spies.forget).toHaveBeenCalledWith("glm~t1");
  expect(spies.drop).toHaveBeenCalledWith("glm~t1");
  vi.unstubAllGlobals();
});
