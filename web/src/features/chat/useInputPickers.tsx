import { KeyboardEvent, useEffect, useMemo, useState } from "react";
import { useResumeSession, useSavedSessions, useSlashCommands } from "./chatQueries";
import { PickerList } from "./PickerList";
import { SlashCommand } from "./types";

export interface InputPickersProps {
  readonly chatKey: string | null;
  readonly text: string;
  setText(text: string): void;
  onResumed?(): void;
}

export interface InputPickers {
  readonly lists: JSX.Element;
  readonly onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => boolean;
  readonly onFocus: () => void;
}

const RESUME_OPEN = /^\/resume\s+$/;
const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;

function filterCommands(commands: readonly SlashCommand[], query: string): readonly SlashCommand[] {
  const needle = query.toLowerCase();
  const ranked: { rank: number; command: SlashCommand }[] = [];
  for (const command of commands) {
    const name = command.name.toLowerCase();
    const description = command.description.toLowerCase();
    const rank = name.startsWith(needle) ? 0 : name.includes(needle) ? 1 : description.includes(needle) ? 2 : -1;
    if (rank >= 0) ranked.push({ rank, command });
  }
  ranked.sort((a, b) => a.rank - b.rank || a.command.name.localeCompare(b.command.name));
  return ranked.map((entry) => entry.command);
}

function ageText(ms: number): string {
  const age = Date.now() - ms;
  if (!Number.isFinite(age) || age < MINUTE_MS) return "just now";
  if (age < HOUR_MS) return `${Math.floor(age / MINUTE_MS)} min ago`;
  if (age < DAY_MS) return `${Math.floor(age / HOUR_MS)} h ago`;
  if (age < 2 * DAY_MS) return "yesterday";
  return `${Math.floor(age / DAY_MS)} days ago`;
}

export function useInputPickers(props: InputPickersProps): InputPickers {
  const { chatKey, text, setText, onResumed } = props;
  const [focused, setFocused] = useState(false);
  const [selected, setSelected] = useState(0);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const resumeOpen = RESUME_OPEN.test(text);
  const resume = useResumeSession(chatKey ?? "");
  const commands = useSlashCommands(chatKey, focused).data;
  const sessions = useSavedSessions(chatKey, resumeOpen).data;
  const slashRows = useMemo(() => {
    const query = text.slice(1);
    if (!text.startsWith("/") || /\s/.test(query)) return [];
    return filterCommands(commands ?? [], query).map((command) => ({
      key: command.name,
      name: `/${command.name}`,
      description: command.description,
    }));
  }, [commands, text]);
  const resumeRows = useMemo(
    () =>
      resumeOpen
        ? (sessions ?? []).map((session) => ({
            key: session.session_id,
            name: session.title,
            description: ageText(session.last_modified_ms),
          }))
        : [],
    [resumeOpen, sessions],
  );
  const rows = resumeRows.length > 0 ? resumeRows : slashRows;
  const open = rows.length > 0 && dismissed !== text;
  useEffect(() => {
    setSelected(0);
  }, [rows]);
  const pick = (index: number): void => {
    const row = rows[index];
    if (!row) return;
    if (resumeRows.length > 0) {
      setText("");
      if (chatKey !== null) resume.mutate(row.key, { onSuccess: () => onResumed?.() });
    } else {
      setText(`/${row.key} `);
    }
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): boolean => {
    if (!open) return false;
    if (event.key === "ArrowDown") setSelected((index) => (index + 1) % rows.length);
    else if (event.key === "ArrowUp") setSelected((index) => (index + rows.length - 1) % rows.length);
    else if (event.key === "Enter" || event.key === "Tab") pick(selected);
    else if (event.key === "Escape") setDismissed(text);
    else return false;
    event.preventDefault();
    event.stopPropagation();
    return true;
  };
  return {
    lists: (
      <>
        <PickerList rows={slashRows} open={open && resumeRows.length === 0} selected={selected} onPick={pick} />
        <PickerList rows={resumeRows} open={open && resumeRows.length > 0} selected={selected} onPick={pick} />
      </>
    ),
    onKeyDown,
    onFocus: () => setFocused(true),
  };
}
