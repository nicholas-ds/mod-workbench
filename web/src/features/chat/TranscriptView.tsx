import { memo } from "react";
import { Agent } from "../../api/queries";
import { Markdown } from "../../shared/Markdown";
import { answerPermission } from "./chatStream";
import { useRunningAgents } from "./runningAgents";
import { TranscriptItem, TranscriptLayout } from "./types";
import { WorkingPill } from "./WorkingPill";

export interface TranscriptViewProps {
  readonly chatKey: string; readonly items: readonly TranscriptItem[]; readonly layout: TranscriptLayout;
  readonly working: boolean; readonly agentsFor: string | null; readonly wobbleNewest?: boolean;
}

const THINKING_TEXT = "thinking", HANDOFF_CLASS = "chat-handoff";

interface LayoutClasses {
  readonly user: string; readonly text: string; readonly error: string; readonly chip: string; readonly notice: string; readonly permission: string;
  readonly permissionText: string; readonly permissionDetail: string; readonly permissionActions: string; readonly allow: string; readonly deny: string;
}

/** CSS class names per layout. Item drawing is shared; only these names differ. */
const LAYOUT_CLASSES: Readonly<Record<TranscriptLayout, LayoutClasses>> = {
  flat: {
    user: "chat-message is-user", text: "chat-message is-reply", error: "chat-message is-error", chip: "chat-chip", notice: "chat-notice",
    permission: "chat-permission", permissionText: "chat-permission-text", permissionDetail: "chat-permission-detail",
    permissionActions: "chat-permission-actions", allow: "clay-button chat-allow", deny: "clay-button clay-quiet chat-deny",
  },
  exchange: {
    user: "dock-message", text: "dock-reply", error: "dock-reply is-error", chip: "dock-chip", notice: "dock-notice",
    permission: "dock-reply dock-permission",
    // The permission text styles are unscoped, so both layouts share them.
    permissionText: "chat-permission-text", permissionDetail: "chat-permission-detail", permissionActions: "dock-permission-actions",
    allow: "clay-button dock-allow", deny: "clay-button clay-quiet dock-deny",
  },
};

interface RowProps {
  readonly item: TranscriptItem; readonly name: string;
  readonly classes: LayoutClasses; readonly wobble: boolean;
}

// One drawing path for both layouts; the layout only picks the CSS classes.
const ItemRow = memo(function ItemRow({ item, name, classes, wobble }: RowProps): JSX.Element {
  const w = wobble ? " wobble-once" : "";
  if (item.kind === "user") return <div className={classes.user + w}><Markdown text={item.text} /></div>;
  if (item.kind === "text") return <div className={classes.text + w}><Markdown text={item.text} /></div>;
  if (item.kind === "handoff") return <div className={HANDOFF_CLASS + w}><Markdown text={item.text} /></div>;
  if (item.kind === "thinking") return <span className={classes.chip + w}>{THINKING_TEXT}</span>;
  if (item.kind === "tool") return <span className={classes.chip + w}>{[item.text, item.detail].filter(Boolean).join(" ")}</span>;
  if (item.kind === "error") return <div className={classes.error + w}>{item.text}</div>;
  if (item.kind === "notice") return <div className={classes.notice + w}>{item.text}</div>;
  if (item.kind === "job") return item.lines.length === 0 ? <span className={classes.chip + w}>{item.text}</span> : (
    <details className="chat-job">
      <summary className={classes.chip}>{item.text}</summary>
      <div className="chat-job-lines">{item.lines.map((line, index) => <div key={index} className="chat-job-line">{line}</div>)}</div>
    </details>);
  const cut = item.text.indexOf("\n");
  return (
    <div className={classes.permission + w}>
      <div className={classes.permissionText}>{cut === -1 ? item.text : item.text.slice(0, cut)}</div>
      {cut === -1 ? null : <div className={classes.permissionDetail}>{item.text.slice(cut + 1)}</div>}
      {item.settled ? <span className={classes.chip}>{item.settled}</span> : (
        <div className={classes.permissionActions}>
          <button type="button" className={classes.allow} onClick={() => answerPermission(name, item.detail, true)}>Allow</button>
          <button type="button" className={classes.deny} onClick={() => answerPermission(name, item.detail, false)}>Deny</button>
        </div>)}
    </div>
  );
});

// "title - last step - N calls": what the worker does now, not only that it runs.
function agentPillLabel(agent: Agent): string {
  const step = [agent.last_tool, agent.last_file].filter(Boolean).join(" ");
  return [agent.title, step, agent.progress, `${agent.tool_calls} calls`].filter(Boolean).join(" · ");
}

// Exchange layout: a user message opens an exchange holding every reply until the next user message; notices stand alone.
function exchangeGroups(items: readonly TranscriptItem[]): TranscriptItem[][] {
  const groups: TranscriptItem[][] = [];
  let exchange: TranscriptItem[] | null = null;
  for (const item of items) {
    if (item.kind === "notice") { exchange = null; groups.push([item]); continue; }
    if (item.kind === "user" || exchange === null) { exchange = []; groups.push(exchange); }
    exchange.push(item);
  }
  return groups;
}

export function TranscriptView({ chatKey, items, layout, working, agentsFor, wobbleNewest }: TranscriptViewProps): JSX.Element {
  const agents = useRunningAgents(agentsFor);
  const classes = LAYOUT_CLASSES[layout];
  const newestId = items.length > 0 ? items[items.length - 1].id : -1;
  const row = (item: TranscriptItem) => (
    <ItemRow key={item.id} item={item} name={chatKey} classes={classes}
      wobble={wobbleNewest === true && item.id === newestId} />);
  const rows = layout === "exchange"
    ? exchangeGroups(items).map((group) => group[0].kind === "notice"
      ? row(group[0]) : <div key={group[0].id} className="dock-exchange">{group.map(row)}</div>) : items.map(row);
  return (
    <>
      {rows}
      {working ? <WorkingPill label={chatKey} className="working-in-thread" /> : null}
      {agents.map((agent) => <WorkingPill key={agent.agent_id} label={agentPillLabel(agent)} className="working-in-thread agents-pill" />)}
    </>
  );
}
