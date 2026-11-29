import { describe, expect, it } from "vitest";
import { Pane } from "../chat/types";
import { useDockStore } from "./dockStore";
import { currentLabel, defaultLabel, folderPaneLabel, freshPane, paneLabel, resolveLabel, targetLabels } from "./dockTargets";

const pane = (name: string, activeAt: string): Pane => ({ name, mod: "CoolMod", active_at: activeAt });

describe("dock target labels", () => {
  it("lists sdk chats first, then panes", () => {
    expect(targetLabels(["main"], [pane("alpha", "2026-11-29T10:00:00Z")]))
      .toEqual(["main", paneLabel("alpha")]);
  });

  it("resolves sdk and pane labels", () => {
    expect(resolveLabel("main", ["main"], [])).toEqual({ kind: "sdk", name: "main" });
    expect(resolveLabel(paneLabel("alpha"), ["main"], [pane("alpha", "2026-11-29T10:00:00Z")]))
      .toEqual({ kind: "pane", name: "alpha" });
    expect(resolveLabel("gone", ["main"], [])).toBeNull();
  });

  it("a folder picks the pane whose mod matches the folder name", () => {
    expect(folderPaneLabel("E:/repos/mods/CoolMod", [pane("alpha", "2026-11-29T10:00:00Z")]))
      .toBe(paneLabel("alpha"));
    expect(folderPaneLabel("E:/repos/mods/Other", [pane("alpha", "2026-11-29T10:00:00Z")])).toBeNull();
  });

  it("the default is the latest pane, else the mod chat, else main", () => {
    const panes = [pane("old", "2026-11-29T09:00:00Z"), pane("new", "2026-11-29T10:00:00Z")];
    expect(defaultLabel("CoolMod", ["CoolMod", "main"], panes)).toBe(paneLabel("new"));
    expect(defaultLabel("CoolMod", ["CoolMod", "main"], [])).toBe("CoolMod");
    expect(defaultLabel(null, ["main"], [])).toBe("main");
  });

  it("a stale pane is not fresh", () => {
    expect(freshPane(pane("old", "2020-01-01T00:00:00Z"), Date.parse("2020-01-01T00:31:00Z"))).toBe(false);
  });

  it("a hand pick holds until the mod changes resets it", () => {
    expect(currentLabel("terminal: alpha", "OtherMod", ["main", "OtherMod"], [])).toBe("terminal: alpha");
    useDockStore.getState().pick("terminal: alpha");
    useDockStore.getState().resetPick();
    expect(currentLabel(useDockStore.getState().pickedLabel, "OtherMod", ["main", "OtherMod"], []))
      .toBe("OtherMod");
  });
});
