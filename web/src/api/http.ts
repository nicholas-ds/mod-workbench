export class HttpError extends Error {
  constructor(readonly status: number, readonly url: string) {
    super(`${status} ${url}`);
  }
}

export async function getJson<T>(url: string): Promise<T> {
  return sendJson<T>("GET", url);
}

export async function sendJson<T>(method: string, url: string, body?: unknown): Promise<T> {
  const init: RequestInit = body === undefined
    ? { method }
    : { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
  const response = await fetch(url, init);
  if (!response.ok) throw new HttpError(response.status, url);
  return response.json() as Promise<T>;
}

export function modUrl(mod: string): string {
  return `/api/mods/${encodeURIComponent(mod)}`;
}

export function boardUrl(mod: string, id: string): string {
  return `${modUrl(mod)}/boards/${encodeURIComponent(id)}`;
}
