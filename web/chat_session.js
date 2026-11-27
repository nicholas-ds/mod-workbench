// One chat against the server stream, recorded into the shared transcript store.

import { JobTranscript } from "./job_transcript.js";
import { TranscriptItemMapper } from "./transcript_item_mapper.js";

export class ChatSession {
  constructor(chatStream, transcripts) {
    this._chatStream = chatStream;
    this._transcripts = transcripts;
    this._mapper = new TranscriptItemMapper();
    this._jobs = new JobTranscript(transcripts);
    this._restored = new Set();
    this._resumed = new Set();
    this._seenJobs = new Map();
  }

  async send(name, text, shownText = text) {
    if (this._transcripts.isRunning(name)) return;
    this._transcripts.add(name, { kind: "user", text: shownText });
    this._transcripts.setRunning(name, true);
    try {
      await this._chatStream.send(name, text);
    } catch (error) {
      this._transcripts.add(name, { kind: "error", text: String(error) });
    } finally {
      this._transcripts.setRunning(name, false);
    }
  }

  // Opens the chat's one endless stream. Output of every turn, also turns
  // the server starts, arrives there.
  async resume(name) {
    if (this._resumed.has(name)) return;
    this._resumed.add(name);
    await this._syncRunning(name);
    this._chatStream.watch(name, (event) => this._apply(name, event));
  }

  async stop(name) {
    try {
      await this._chatStream.stop(name);
    } catch (error) {
      this._transcripts.add(name, { kind: "error", text: String(error) });
    }
  }

  async forget(name) {
    this._restored.delete(name);
    this._resumed.delete(name);
    this._seenJobs.delete(name);
    this._chatStream.unwatch(name);
  }

  async answerPermission(name, requestId, allowed) {
    this._transcripts.settle(name, requestId, allowed ? "allowed" : "denied");
    try {
      await this._chatStream.answerPermission(name, requestId, allowed);
    } catch (error) {
      this._transcripts.add(name, { kind: "error", text: String(error) });
    }
  }

  // History replaces the transcript in one shot; live events afterwards append.
  async restore(name) {
    if (this._restored.has(name)) return;
    this._restored.add(name);
    await this._markStreamStart(name);
    try {
      const events = await this._chatStream.history(name);
      this._transcripts.replaceAll(name, this._mapper.items(events));
    } catch {}
  }

  // The seq is read before the history, so an event between the two reads is not lost.
  async _markStreamStart(name) {
    try {
      const info = await this._chatStream.sessionInfo(name);
      this._chatStream.startAt(name, info.last_seq);
    } catch {}
  }

  async _syncRunning(name) {
    try {
      const info = await this._chatStream.sessionInfo(name);
      this._transcripts.setRunning(name, info.running);
      this._transcripts.setJobsRunning(name, info.running_jobs ?? 0);
    } catch {}
  }

  // A job event that is new or ended changes the running job count, so ask the server for it.
  _trackJobs(name, event) {
    if (event.kind !== "job") return;
    const seen = this._seenJobs.get(name) ?? new Set();
    const isNew = !seen.has(event.job_id);
    seen.add(event.job_id);
    this._seenJobs.set(name, seen);
    if (isNew || event.job_state !== "running") this._syncRunning(name);
  }

  // The server owns the turn state. A notice or a clear also arrives between
  // turns, so an event kind alone never proves that a turn started.
  _trackRunning(name, event) {
    if (event.kind === "result") this._transcripts.setRunning(name, false);
    else if (!JobTranscript.isJobEvent(event) && !this._transcripts.isRunning(name)) {
      this._syncRunning(name);
    }
  }

  _apply(name, event) {
    if (event.kind === "cleared") this._transcripts.clear(name);
    if (event.kind === "permission-settled") {
      this._transcripts.settle(name, event.detail, event.text);
      return;
    }
    this._trackRunning(name, event);
    if (JobTranscript.isJobEvent(event)) {
      this._trackJobs(name, event);
      this._jobs.apply(name, event);
      return;
    }
    const item = this._mapper.item(event);
    if (item) this._transcripts.add(name, item);
  }
}
