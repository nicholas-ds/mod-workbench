import { MutableRefObject, useRef } from "react";
import { renderHook } from "@testing-library/react";
import { expect, it } from "vitest";
import { useInputFocus } from "./useInputFocus";

it("focuses on a key change and not on a rerender with the same key", () => {
  const { result, rerender } = renderHook<MutableRefObject<HTMLTextAreaElement | null>, string | null>(
    (key) => {
      const ref = useRef<HTMLTextAreaElement | null>(null);
      useInputFocus(ref, key, true);
      return ref;
    },
    { initialProps: null },
  );
  const input = document.createElement("textarea");
  document.body.appendChild(input);
  result.current.current = input;
  rerender("a");
  expect(document.activeElement).toBe(input);
  input.blur();
  rerender("a");
  expect(document.activeElement).not.toBe(input);
});
