// Dock targets: SDK orchestrator chats and fresh terminal panes, as picker labels.
import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useViewContext } from "../../app/viewContext";
import { getJson } from "../../api/http";
import { queryKeys } from "../../api/keys";
import { useOrchestrators } from "../chat/chatQueries";
import { DockTarget, Pane } from "../chat/types";
import { useDockStore } from "./dockStore";

const PANE_PREFIX = "terminal: ";
const MAIN_LABEL = "main";
const FRESH_MS = 30 * 60 * 1000;

interface PanesBody { readonly panes: readonly Pane[] }

export const paneLabel = (name: string): string => `${PANE_PREFIX}${name}`;

export const freshPane = (pane: Pane, now: number = Date.now()): boolean => {
  const active = Date.parse(pane.active_at);
  return !Number.isNaN(active) && now - active <= FRESH_MS;
};

export function targetLabels(sdkNames: readonly string[], panes: readonly Pane[]): readonly string[] {
  return [...sdkNames, ...panes.map((pane) => paneLabel(pane.name))];
}

export function resolveLabel(label: string, sdkNames: readonly string[], panes: readonly Pane[]): DockTarget | null {
  if (sdkNames.includes(label)) return { kind: "sdk", name: label };
  const pane = panes.find((entry) => paneLabel(entry.name) === label);
  return pane === undefined ? null : { kind: "pane", name: pane.name };
}

export function folderPaneLabel(folder: string, panes: readonly Pane[]): string | null {
  const repo = folder.split(/[\/\\]/).filter(Boolean).pop() ?? "";
  const pane = panes.find((entry) => entry.mod === repo);
  return pane === undefined ? null : paneLabel(pane.name);
}

export function defaultLabel(mod: string | null, sdkNames: readonly string[], panes: readonly Pane[]): string {
  const latest = panes.reduce<Pane | null>((best, pane) =>
    best === null || Date.parse(pane.active_at) > Date.parse(best.active_at) ? pane : best, null);
  if (latest !== null) return paneLabel(latest.name);
  if (mod !== null && sdkNames.includes(mod)) return mod;
  if (sdkNames.includes(MAIN_LABEL)) return MAIN_LABEL;
  return targetLabels(sdkNames, panes)[0] ?? "";
}

export const currentLabel = (
  picked: string | null, mod: string | null, sdkNames: readonly string[], panes: readonly Pane[],
): string => picked ?? defaultLabel(mod, sdkNames, panes);

export interface DockTargetState {
  readonly label: string;
  readonly target: DockTarget | null;
  readonly panes: readonly Pane[];
}

export function useDockTarget(): DockTargetState {
  const { mod } = useViewContext();
  const pickedLabel = useDockStore((state) => state.pickedLabel);
  const folderRequest = useDockStore((state) => state.folderRequest);
  const resetPick = useDockStore((state) => state.resetPick);
  const orchestrators = useOrchestrators();
  const panesQuery = useQuery({ queryKey: queryKeys.panes(), queryFn: () => getJson<PanesBody>("/api/panes") });
  const sdkNames = useMemo(() => (orchestrators.data ?? []).map((entry) => entry.name), [orchestrators.data]);
  const panes = useMemo(() => (panesQuery.data?.panes ?? []).filter((pane) => freshPane(pane)), [panesQuery.data]);
  useEffect(() => resetPick(), [mod, resetPick]);
  useEffect(() => {
    // The store has no clear action for folderRequest, so the request is consumed here.
    if (folderRequest === null) return;
    useDockStore.setState({ folderRequest: null });
    useDockStore.getState().pick(folderPaneLabel(folderRequest, panes) ?? defaultLabel(mod, sdkNames, panes));
  }, [folderRequest, panes, sdkNames, mod]);
  const label = currentLabel(pickedLabel, mod, sdkNames, panes);
  return { label, target: resolveLabel(label, sdkNames, panes), panes };
}
