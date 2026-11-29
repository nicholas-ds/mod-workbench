import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { BoardItem } from "../../api/queries";
import { Markdown } from "../../shared/Markdown";

export interface ItemViewProps {
  readonly item: BoardItem;
  readonly linked: boolean;
}

async function fetchItemText(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return response.text();
}

function fileSize(bytes: number): string {
  if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

async function fetchItemSize(url: string): Promise<string | null> {
  const response = await fetch(url, { method: "HEAD" });
  const bytes = Number(response.headers.get("content-length"));
  return bytes ? fileSize(bytes) : null;
}

export function ItemView(props: ItemViewProps): JSX.Element {
  const item = props.item;
  const isText = item.kind === "text";
  const showSize = !(isText || item.kind === "image" || item.kind === "html" || item.kind === "svg" || item.kind === "swf");
  const text = useQuery({ queryKey: ["item", item.url], queryFn: () => fetchItemText(item.url), enabled: isText });
  const size = useQuery({ queryKey: ["item-size", item.url], queryFn: () => fetchItemSize(item.url), enabled: showSize });
  const isMarkdown = item.file.toLowerCase().endsWith(".md");
  let well: ReactNode;
  if (item.kind === "image") {
    well = <img src={item.url} alt={item.caption} loading="lazy" />;
  } else if (item.kind === "html" || item.kind === "svg") {
    well = (
      <>
        <iframe sandbox="" src={item.url} title={item.caption} />
        <div className="note-capture" title="Click to leave a note" />
      </>
    );
  } else if (isText) {
    if (text.isError) well = <pre className="item-text">{`could not load ${item.file}`}</pre>;
    else if (isMarkdown && text.data !== undefined) well = <Markdown text={text.data} />;
    else well = <pre className="item-text">{text.data ?? ""}</pre>;
  } else if (item.kind === "swf") {
    well = (
      <>
        <b>{item.file}</b>
        <span className="item-line">SWF playback comes in Layer 2</span>
      </>
    );
  } else {
    well = (
      <>
        <b>{item.file}</b>
        {size.data ? <span className="item-line">{size.data}</span> : null}
      </>
    );
  }
  return (
    <div className={props.linked ? "item is-linked" : "item"} data-file={item.file}>
      <div className="stage-bezel">
        <div className="stage-ring">
          <div className="clay-well item-well">{well}</div>
        </div>
      </div>
      <span className="cap">{item.caption}</span>
    </div>
  );
}
