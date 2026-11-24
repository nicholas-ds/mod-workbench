// Shared chat transcript store: per-orchestrator items and running flag, with listeners.

const DEFAULT_TEXT = "";
const DEFAULT_DETAIL = "";
const DEFAULT_SETTLED = "";
const PERMISSION_KIND = "permission";

export class ChatTranscripts {
  constructor() {
    this._items = new Map();
    this._running = new Map();
    this._jobsRunning = new Map();
    this._listeners = new Set();
  }

  items(name) {
    return [...this._itemsFor(name)];
  }

  add(name, item) {
    this._itemsFor(name).push(this._normalize(item));
    this._notify(name);
  }

  // Replaces the first item that `find` accepts with `build(existing)`, or appends a new one.
  upsert(name, find, build) {
    const items = this._itemsFor(name);
    const index = items.findIndex(find);
    const item = this._normalize(build(index === -1 ? null : items[index]));
    if (index === -1) items.push(item);
    else items[index] = item;
    this._notify(name);
  }

  // Replaces the whole transcript for one name with a single notification.
  replaceAll(name, items) {
    this._items.set(name, items.map((item) => this._normalize(item)));
    this._notify(name);
  }

  settle(name, requestId, outcome) {
    const item = this._itemsFor(name)
      .find((item) => item.kind === PERMISSION_KIND && item.detail === requestId);
    if (!item) return;
    item.settled = outcome;
    this._notify(name);
  }

  // Explicit clearing, for callers that mean to wipe a transcript. Event
  // kinds never clear as a side effect.
  clear(name) {
    this._items.set(name, []);
    this._notify(name);
  }

  drop(name) {
    this._items.delete(name);
    this._running.delete(name);
    this._jobsRunning.delete(name);
    this._notify(name);
  }

  isRunning(name) {
    return this._running.get(name) ?? false;
  }

  // Busy: a turn is open, or a background job of the chat still runs. Sending stays tied to isRunning.
  isBusy(name) {
    return this.isRunning(name) || (this._jobsRunning.get(name) ?? 0) > 0;
  }

  busyNames() {
    return [...new Set([...this._running.keys(), ...this._jobsRunning.keys()])]
      .filter((name) => this.isBusy(name));
  }

  setJobsRunning(name, count) {
    this._jobsRunning.set(name, count);
    this._notify(name);
  }

  setRunning(name, running) {
    this._running.set(name, running);
    this._notify(name);
  }

  subscribe(listener) {
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }

  _itemsFor(name) {
    if (!this._items.has(name)) this._items.set(name, []);
    return this._items.get(name);
  }

  _normalize(item) {
    return {
      kind: item.kind,
      text: item.text ?? DEFAULT_TEXT,
      detail: item.detail ?? DEFAULT_DETAIL,
      settled: item.settled ?? DEFAULT_SETTLED,
      key: item.key ?? "",
      toolUseId: item.toolUseId ?? "",
      lines: item.lines ?? [],
    };
  }

  _notify(name) {
    for (const listener of this._listeners) listener(name);
  }
}
