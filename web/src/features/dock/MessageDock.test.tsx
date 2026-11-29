import { describe, expect, it } from "vitest";
import { sdkPrompt } from "./MessageDock";
import { ViewContext } from "../../app/viewContext";

const context = (board: string | null): ViewContext => ({ view: "board", section: "mods", mod: "m", board, item: 2, question: "q1" });

describe("sdkPrompt", () => {
  it("prefixes the board context", () => {
    expect(sdkPrompt(context("b"), "hi")).toBe("(The author is looking at board b, item 2, question q1. Leave out parts that are null.)\nhi");
  });
  it("leaves text alone without a board", () => {
    expect(sdkPrompt(context(null), "hi")).toBe("hi");
  });
  it("leaves slash commands alone", () => {
    expect(sdkPrompt(context("b"), "/clear")).toBe("/clear");
  });
});
