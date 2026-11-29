import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { useNextQuestionRedirect } from "./useNextQuestionRedirect";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const json = (data: unknown): Response => new Response(JSON.stringify(data));
const DATA: Record<string, unknown> = {
  "/api/mods": { rows: [{ name: "m1" }, { name: "m2", error: "down" }] },
  "/api/mods/m1/boards?state=open": { table: { rows: [
    { id: "b1", blocking: true, created: "9" }, { id: "b3", blocking: false, created: "2" },
    { id: "b2", blocking: false, created: "1" }] } },
  "/api/mods/m1/boards/b1": { permanent: false, questions: [{ id: "q" }], answers: [{ question_id: "q" }] },
  "/api/mods/m1/boards/b2": { permanent: false, questions: [{ id: "q" }], answers: [] },
};

const Probe = ({ redirect }: { readonly redirect: () => void }): JSX.Element => {
  redirect();
  const location = useLocation();
  return <span data-testid="url">{location.pathname + location.search}</span>;
};

const home = (redirect: () => void): JSX.Element => (
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={["/section/mods"]}><Probe redirect={redirect} /></MemoryRouter>
  </QueryClientProvider>);

it("opens the first board with an open question, blocking first then oldest", async () => {
  const fetchMock = vi.fn((url: RequestInfo | URL) => Promise.resolve(json(DATA[String(url)] ?? {})));
  vi.stubGlobal("fetch", fetchMock);
  window.location.hash = "#/section/mods";
  render(home(useNextQuestionRedirect));
  await waitFor(() => expect(screen.getByTestId("url").textContent).toBe("/board/m1/b2"));
  expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith("/boards/b3"))).toBe(false);
  expect(fetchMock.mock.calls.some(([url]) => String(url).includes("/m2/"))).toBe(false);
});

it("stays on home when the page loaded with a hash", async () => {
  window.location.hash = "#/board/m1/b1";
  vi.resetModules();
  const fresh = await import("./useNextQuestionRedirect");
  const fetchMock = vi.fn((url: RequestInfo | URL) => Promise.resolve(json(DATA[String(url)] ?? {})));
  vi.stubGlobal("fetch", fetchMock);
  render(home(fresh.useNextQuestionRedirect));
  await waitFor(() => expect(fetchMock.mock.calls.length).toBeGreaterThan(0));
  expect(screen.getByTestId("url").textContent).toBe("/section/mods");
  expect(fetchMock.mock.calls.some(([url]) => String(url).includes("/boards"))).toBe(false);
});
