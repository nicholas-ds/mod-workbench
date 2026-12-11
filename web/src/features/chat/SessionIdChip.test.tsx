import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SessionIdChip } from "./SessionIdChip";

const FULL_ID = "9f0c2a41-7b3e-4c5d-8f6a-1b2c3d4e5f60";
let sessionId = FULL_ID;

vi.mock("./chatQueries", () => ({
  useSessionInfo: () => ({ data: { session_id: sessionId, folder: "", running: false, context_percent: null } }),
}));

afterEach(() => { cleanup(); sessionId = FULL_ID; });

it("shows a short id word, not the full session id", () => {
  render(<SessionIdChip chatKey="orch" />);
  const chip = screen.getByRole("button");
  expect(chip.textContent).toBe("9f0c2a41");
  expect(chip.textContent).not.toContain(FULL_ID);
});

it("keeps the full session id in the hover title", () => {
  render(<SessionIdChip chatKey="orch" />);
  expect(screen.getByRole("button").getAttribute("title")).toContain(FULL_ID);
});

it("an empty session id shows the no-session text", () => {
  sessionId = "";
  render(<SessionIdChip chatKey="orch" />);
  const chip = screen.getByRole("button") as HTMLButtonElement;
  expect(chip.textContent).toBe("no session yet");
  expect(chip.disabled).toBe(true);
});
