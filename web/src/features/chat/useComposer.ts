import { Dispatch, FormEvent, KeyboardEvent, RefObject, SetStateAction, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../../api/keys";
import { useInputFocus } from "./useInputFocus";
import { InputPickers, useInputPickers } from "./useInputPickers";
import { UploadAttach, useUploadAttach } from "./useUploadAttach";

export interface ComposerOptions {
  readonly chatKey: string | null;
  readonly running: boolean;
  readonly uploadName?: string | null;
  readonly droppedPaths?: readonly string[];
  onSend(text: string): void;
}

export interface Composer {
  readonly text: string;
  readonly setText: Dispatch<SetStateAction<string>>;
  readonly input: RefObject<HTMLTextAreaElement>;
  readonly ready: boolean;
  readonly send: () => void;
  readonly onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  readonly onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  readonly attach: UploadAttach;
  readonly pickers: InputPickers;
}

export function useComposer(options: ComposerOptions): Composer {
  const [text, setText] = useState("");
  const input = useRef<HTMLTextAreaElement | null>(null);
  const seenDrops = useRef(options.droppedPaths?.length ?? 0);
  const queryClient = useQueryClient();
  const pickers = useInputPickers({ chatKey: options.chatKey, text, setText, onResumed: () => {
    if (options.chatKey !== null) void queryClient.invalidateQueries({ queryKey: queryKeys.chatSession(options.chatKey) });
  } });
  const appendText = (paths: readonly string[]): void => {
    const joined = paths.join("\n");
    setText((current) => current === "" || current.endsWith("\n") ? current + joined : `${current}\n${joined}`);
  };
  const attach = useUploadAttach({ uploadName: options.uploadName ?? options.chatKey, errorKey: options.chatKey, append: appendText });
  useEffect(() => {
    const dropped = options.droppedPaths ?? [];
    const fresh = dropped.slice(seenDrops.current);
    seenDrops.current = dropped.length;
    if (fresh.length > 0) appendText(fresh);
  }, [options.droppedPaths]);
  useInputFocus(input, options.chatKey, true);
  const ready = options.chatKey !== null && !options.running;
  const send = (): void => {
    if (!ready || text === "") return;
    options.onSend(text);
    setText("");
  };
  // Enter sends; Shift+Enter makes a new line. The picker may swallow the key first.
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (pickers.onKeyDown(event)) return;
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    send();
  };
  const onSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    send();
  };
  return { text, setText, input, ready, send, onKeyDown, onSubmit, attach, pickers };
}
