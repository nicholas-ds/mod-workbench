// Folds job events into the transcript: one updating line per job, with the
// job's own output (subagent text and tools) collected under that line.

const CHILD_KINDS = ["text", "tool"];

export class JobTranscript {
  constructor(transcripts) {
    this._transcripts = transcripts;
  }

  static isJobEvent(event) {
    return event.kind === "job" || (event.job_tool_use_id ?? "") !== "";
  }

  apply(name, event) {
    if (event.kind === "job") this._applyJob(name, event);
    else if (CHILD_KINDS.includes(event.kind)) this._applyChild(name, event);
  }

  _applyJob(name, event) {
    this._transcripts.upsert(name, this._finder(event), (existing) => ({
      kind: "job",
      text: JobTranscript.label(event),
      key: event.job_id,
      toolUseId: event.job_tool_use_id,
      lines: existing?.lines ?? [],
    }));
  }

  _applyChild(name, event) {
    const line = event.kind === "tool" ? event.tool_name : event.text;
    this._transcripts.upsert(name, this._finder(event), (existing) => ({
      kind: "job",
      text: existing?.text ?? "agent",
      key: existing?.key ?? "",
      toolUseId: event.job_tool_use_id,
      lines: [...(existing?.lines ?? []), line],
    }));
  }

  _finder(event) {
    return (item) => item.kind === "job"
      && ((event.job_tool_use_id !== "" && item.toolUseId === event.job_tool_use_id)
        || (event.job_id !== "" && item.key === event.job_id));
  }

  static label(event) {
    const running = event.job_state === "running";
    const progress = running && event.tool_name ? ` (${event.tool_name})` : "";
    const summary = event.detail ? ` - ${event.detail}` : "";
    return `${event.job_type || "job"}: ${event.text} - ${event.job_state}${progress}${summary}`;
  }
}
