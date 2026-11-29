import { expect, it } from "vitest";
import { buildItem, foldEvent, jobLabel } from "./transcriptFold";
import type { ChatEvent, NewItem, TranscriptItem } from "./types";

let nextId = 1;
const fold = (items: readonly TranscriptItem[], event: ChatEvent): readonly TranscriptItem[] =>
  foldEvent(items, event, () => nextId++);
const event = (kind: string, extra: Partial<ChatEvent> = {}): ChatEvent => ({ kind, ...extra });
const draft = (text: string): NewItem => ({ kind: "text", text });
const item = (text: string): TranscriptItem => buildItem(draft(text), nextId++);

it("text events append", () => {
  const first = fold([], event("text", { text: "hello" }));
  const second = fold(first, event("text", { text: " world" }));
  expect(second.map((entry) => entry.text)).toEqual(["hello", " world"]);
  expect(second.map((entry) => entry.id)).toEqual([1, 2]);
  expect(second[0]).toBe(first[0]);
  expect(fold(second, event("result"))).toBe(second);
});

it("a job start and end fold into one job item with label", () => {
  const running = { job_id: "j1", job_type: "scan", text: "rebuild", job_state: "running", tool_name: "edit" };
  const started = fold([], event("job", running));
  expect(started).toHaveLength(1);
  expect(started[0].kind).toBe("job");
  expect(started[0].text).toBe("scan: rebuild - running (edit)");
  const done = fold(started, event("job", { ...running, job_state: "done", tool_name: undefined }));
  expect(done).toHaveLength(1);
  expect(done[0].id).toBe(started[0].id);
  expect(done[0].text).toBe("scan: rebuild - done");
  expect(done[0].text).toBe(jobLabel(event("job", { ...running, job_state: "done", tool_name: undefined })));
});

it("a job child line lands under the job item", () => {
  const started = fold([], event("job", { job_id: "j1", job_type: "agent", text: "explore", job_state: "running" }));
  const child = fold(started, event("text", { text: "found it", job_tool_use_id: "t1", job_id: "j1" }));
  expect(child).toHaveLength(1);
  expect(child[0].lines).toEqual(["found it"]);
  expect(child[0].id).toBe(started[0].id);
});

it("a cleared event empties", () => {
  const items = [item("a"), item("b")];
  const cleared = fold(items, event("cleared", { text: "Chat cleared." }));
  expect(cleared.map((entry) => entry.kind)).toEqual(["notice"]);
  expect(cleared[0].text).toBe("Chat cleared.");
  expect(cleared.some((entry) => entry.id === items[0].id)).toBe(false);
});
