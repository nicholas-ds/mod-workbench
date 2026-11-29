import { ChangeEvent, ClipboardEvent, ClipboardEventHandler, DOMAttributes, DragEvent, useRef, useState } from "react";
import { uploadChatFile } from "./chatQueries";
import { useTranscriptStore } from "./transcriptStore";

export interface UploadAttach {
  readonly dropping: boolean;
  readonly onPaste: ClipboardEventHandler<HTMLTextAreaElement>;
  readonly dropHandlers: Pick<DOMAttributes<HTMLElement>, "onDragOver" | "onDragLeave" | "onDrop">;
  button(className?: string): JSX.Element;
}

export interface UploadAttachProps {
  readonly uploadName: string | null;
  readonly errorKey: string | null;
  append(paths: readonly string[]): void;
}

export function useUploadAttach(props: UploadAttachProps): UploadAttach {
  const [dropping, setDropping] = useState(false);
  const fileInput = useRef<HTMLInputElement | null>(null);
  const attach = async (name: string, files: readonly File[] | FileList): Promise<void> => {
    const paths: string[] = [];
    for (const file of files) {
      try {
        paths.push(await uploadChatFile(name, file));
      } catch (error) {
        if (props.errorKey) useTranscriptStore.getState().add(props.errorKey, { kind: "error", text: String(error) });
      }
    }
    if (paths.length > 0) props.append(paths);
  };
  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>): void => {
    const images = Array.from(event.clipboardData.files).filter((file) => file.type.startsWith("image/"));
    if (images.length === 0) return;
    event.preventDefault();
    const renamed = images.map((file, index) => {
      const extension = file.type.slice("image/".length) || "png";
      return new File([file], `pasted-${Date.now()}-${index}.${extension}`, { type: file.type });
    });
    if (props.uploadName !== null) void attach(props.uploadName, renamed);
  };
  const dropHandlers: UploadAttach["dropHandlers"] = {
    onDragOver: (event: DragEvent<HTMLElement>) => { event.preventDefault(); setDropping(true); },
    onDragLeave: () => setDropping(false),
    onDrop: (event: DragEvent<HTMLElement>) => {
      event.preventDefault();
      setDropping(false);
      if (props.uploadName !== null) void attach(props.uploadName, event.dataTransfer.files);
    },
  };
  const button = (className?: string): JSX.Element => (
    <span className="attach-wrap">
      <input ref={fileInput} type="file" multiple hidden
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          if (props.uploadName !== null) void attach(props.uploadName, event.target.files ?? []);
          event.target.value = "";
        }} />
      <button type="button" className={className ? `clay-button clay-quiet ${className}` : "clay-button clay-quiet"}
        onClick={() => fileInput.current?.click()}>attach</button>
    </span>
  );
  return { dropping, onPaste, dropHandlers, button };
}
