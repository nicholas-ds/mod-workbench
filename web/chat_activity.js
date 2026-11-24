// Tells the working notice whether an orchestrator chat is busy (a turn or a job), and which one.

export class ChatActivity {
  constructor(transcripts) {
    this._transcripts = transcripts;
  }

  isRunning() {
    return this.target() !== null;
  }

  target() {
    return this._transcripts.busyNames()[0] ?? null;
  }

  subscribe(listener) {
    this._transcripts.subscribe(listener);
  }
}
