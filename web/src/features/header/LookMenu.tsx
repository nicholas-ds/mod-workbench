import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import * as Popover from "@radix-ui/react-popover";

const THEME_KEY = "wb-theme";
const GREY_KEY = "wb-grey";
const THEMES = ["classic", "calm"];

const applyTheme = (theme: string): void => {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem(THEME_KEY, theme);
};

const applyGrey = (on: boolean): void => {
  document.documentElement.dataset.grey = on ? "1" : "0";
  if (on) localStorage.setItem(GREY_KEY, "1");
  else localStorage.removeItem(GREY_KEY);
};

export function LookMenu(): JSX.Element {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved !== null && THEMES.includes(saved) ? saved : THEMES[0];
  });
  const [grey, setGrey] = useState(() => localStorage.getItem(GREY_KEY) === "1");
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    applyTheme(theme);
    applyGrey(grey);
  }, []);
  const option = (label: string, pressed: boolean, onChoose: () => void): JSX.Element => (
    <button key={label} type="button" className="clay-button clay-quiet"
      aria-pressed={pressed ? "true" : "false"} onClick={onChoose}>
      {label}
    </button>
  );
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger className="clay-button clay-quiet theme-first" id="look" type="button">
        design
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content onInteractOutside={(event) => {
          if (panelRef.current?.contains(event.detail.originalEvent.target as Node)) event.preventDefault();
        }}>
          {createPortal(
            <div ref={panelRef} className="look-panel clay-small">
              {THEMES.map((name) => option(name, theme === name, () => { applyTheme(name); setTheme(name); }))}
              {option("greyscale", grey, () => { applyGrey(!grey); setGrey(!grey); })}
            </div>,
            document.body,
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
