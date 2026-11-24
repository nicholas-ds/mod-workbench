// The chat server connection: one endless sequenced event stream per open chat,
// the submit route and the small chat routes.

const RECONNECT_MS = 1500;
const NOT_FOUND = 404;

export class ChatStream {
  constructor() {
    this._lastSeq = new Map();
    this._watches = new Map();
  }

  async orchestrators() {
    const response = await fetch("/api/chat");
    if (!response.ok) throw new Error(await this._detail(response));
    const body = await response.json();
    return body.orchestrators;
  }

  // Submits the text. The reply output arrives on the watch stream, so the body is only drained.
  async send(name, text) {
    const response = await fetch(`/api/chat/${encodeURIComponent(name)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (!response.ok) throw new Error(await this._detail(response));
    await this._readEvents(response, () => {});
  }

  // Keeps one stream open for the chat; after a drop it resumes after the last seq it saw.
  watch(name, onEvent) {
    if (this._watches.has(name)) return;
    const controller = new AbortController();
    this._watches.set(name, controller);
    this._watchLoop(name, onEvent, controller.signal);
  }

  // Fixes the first stream position of a chat: events after `seq` are not in the history read next.
  startAt(name, seq) {
    if (!this._lastSeq.has(name)) this._lastSeq.set(name, seq);
  }

  unwatch(name) {
    this._watches.get(name)?.abort();
    this._watches.delete(name);
    this._lastSeq.delete(name);
  }

  async _watchLoop(name, onEvent, signal) {
    while (!signal.aborted) {
      try {
        const last = this._lastSeq.get(name);
        const query = last === undefined ? "" : `?after=${last}`;
        const response = await fetch(`/api/chat/${encodeURIComponent(name)}/stream${query}`, { signal });
        if (response.status === NOT_FOUND) return;
        if (response.ok) await this._readEvents(response, onEvent, (seq) => this._lastSeq.set(name, seq));
      } catch {}
      await new Promise((resolve) => setTimeout(resolve, RECONNECT_MS));
    }
  }

  async history(name) {
    const response = await fetch(`/api/chat/${encodeURIComponent(name)}/history`);
    if (!response.ok) throw new Error(await this._detail(response));
    const body = await response.json();
    return body.events;
  }

  async sessionInfo(name) {
    const response = await fetch(`/api/chat/${encodeURIComponent(name)}/session`);
    if (!response.ok) throw new Error(await this._detail(response));
    const body = await response.json();
    return body;
  }

  async threads(orchestrator) {
    const response = await fetch(`/api/chat/${encodeURIComponent(orchestrator)}/threads`);
    if (!response.ok) throw new Error(await this._detail(response));
    const body = await response.json();
    return body.threads;
  }

  async addThread(orchestrator) {
    const response = await fetch(`/api/chat/${encodeURIComponent(orchestrator)}/threads`, { method: "POST" });
    if (!response.ok) throw new Error(await this._detail(response));
    return response.json();
  }

  async removeThread(orchestrator, threadId) {
    const response = await fetch(`/api/chat/${encodeURIComponent(orchestrator)}/threads/${encodeURIComponent(threadId)}`, { method: "DELETE" });
    if (!response.ok) throw new Error(await this._detail(response));
  }

  async stop(name) {
    const response = await fetch(`/api/chat/${encodeURIComponent(name)}/stop`, { method: "POST" });
    if (!response.ok) throw new Error(await this._detail(response));
    return response.json();
  }

  async setBackend(name, backend) {
    const response = await fetch(`/api/chat/${encodeURIComponent(name)}/backend`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ backend }),
    });
    if (!response.ok) throw new Error(await this._detail(response));
    return response.json();
  }

  async answerPermission(name, requestId, allowed) {
    const response = await fetch(`/api/chat/${encodeURIComponent(name)}/permission`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ request_id: requestId, decision: allowed ? "allow" : "deny" }),
    });
    if (!response.ok) throw new Error(await this._detail(response));
    return response.json();
  }

  async upload(name, file) {
    const response = await fetch(`/api/chat/${encodeURIComponent(name)}/upload?filename=${encodeURIComponent(file.name)}`, {
      method: "POST",
      body: file,
    });
    if (!response.ok) throw new Error(await this._detail(response));
    const body = await response.json();
    return body.path;
  }

  async _readEvents(response, onEvent, onSeq = () => {}) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffered = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffered += decoder.decode(value, { stream: true });
      buffered = this._emit(buffered, onEvent, onSeq);
    }
    this._emit(`${buffered}\n\n`, onEvent, onSeq);
  }

  _emit(buffered, onEvent, onSeq) {
    const parts = buffered.split("\n\n");
    const remainder = parts.pop();
    for (const part of parts) this._emitPart(part, onEvent, onSeq);
    return remainder;
  }

  _emitPart(part, onEvent, onSeq) {
    for (const line of part.split("\n")) {
      if (line.startsWith("data: ")) onEvent(JSON.parse(line.slice("data: ".length)));
      if (line.startsWith("id: ")) onSeq(Number(line.slice("id: ".length)));
    }
  }

  async _detail(response) {
    try {
      const body = await response.json();
      return body.detail ?? String(response.status);
    } catch {
      return String(response.status);
    }
  }
}
