import { RefObject, useEffect, useRef } from "react";

export function useInputFocus(ref: RefObject<HTMLTextAreaElement>, openKey: string | null, active: boolean): void {
  const previousKey = useRef(openKey);
  // Deps stay openKey-only on purpose: no other data change may steal focus.
  useEffect(() => {
    const changed = previousKey.current !== openKey;
    previousKey.current = openKey;
    if (active && changed) ref.current?.focus();
  }, [openKey]);
}
