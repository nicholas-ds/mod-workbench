import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useOpenConversation } from "./chatStream";

const signals: AbortSignal[] = [];

beforeEach(() => {
  signals.length = 0;
  vi.stubGlobal("fetch", vi.fn((url: string, init?: RequestInit) => {
    const path = String(url);
    if (path.includes("/stream")) {
      signals.push(init?.signal as AbortSignal);
      return new Promise<Response>(() => {});
    }
    if (path.endsWith("/session")) return Promise.resolve(new Response(JSON.stringify({ last_seq: 0, running: false }), { status: 200 }));
    return Promise.resolve(new Response(JSON.stringify({ events: [] }), { status: 200 }));
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it("unmount aborts the stream", async () => {
  const { unmount } = renderHook(() => useOpenConversation("a"));
  await waitFor(() => expect(signals.length).toBe(1));
  unmount();
  expect(signals[0].aborted).toBe(true);
});

it("two readers keep the stream", async () => {
  const first = renderHook(() => useOpenConversation("a"));
  const second = renderHook(() => useOpenConversation("a"));
  await waitFor(() => expect(signals.length).toBe(1));
  first.unmount();
  expect(signals[0].aborted).toBe(false);
  second.unmount();
  expect(signals[0].aborted).toBe(true);
});

it("a key change closes the old stream", async () => {
  const { rerender } = renderHook((key: string | null) => useOpenConversation(key), { initialProps: "a" });
  await waitFor(() => expect(signals.length).toBe(1));
  rerender("b");
  await waitFor(() => expect(signals.length).toBe(2));
  expect(signals[0].aborted).toBe(true);
  expect(signals[1].aborted).toBe(false);
});
