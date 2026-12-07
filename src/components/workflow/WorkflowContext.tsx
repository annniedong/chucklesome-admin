"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { findWorkflow, type ALL_WORKFLOWS } from "@/config/admin-nav";
import { sanitizePicks, type FillValues, type Pick, type PickKind, type Picks } from "@/lib/picks";

type ActiveWorkflow = (typeof ALL_WORKFLOWS)[number];

type WorkflowValue = {
  // The task the admin pressed "Start this task" on, if any.
  active: ActiveWorkflow | null;
  // The last step page the admin was on, so the bar can lead back to it.
  lastStep: number;
  start: (id: string) => void;
  end: () => void;
  setLastStep: (index: number) => void;
  // What the admin has picked during this task, so later steps can pre-select it.
  picks: Picks;
  // Remembers a pick; does nothing when no task is active.
  setPick: (kind: PickKind, pick: Pick) => void;
  clearPick: (kind: PickKind) => void;
  // Choices the help assistant asked the next page to select, with or without a task.
  fill: FillValues | null;
  requestFill: (values: FillValues) => void;
  // A page calls this once it has applied (or cannot apply) a requested choice.
  takeFill: (kind: PickKind) => void;
};

const STORAGE_KEY = "crackd.activeWorkflow";

const WorkflowContext = createContext<WorkflowValue | null>(null);

// Remembers the task an admin is working through for this browser tab, so the step
// bar can follow them from page to page. Storage is a convenience: if it is blocked,
// the task simply lasts until the page reloads.
export function WorkflowProvider({ children }: { children: ReactNode }) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [lastStep, setLastStep] = useState(0);
  const [picks, setPicks] = useState<Picks>({});
  const [fill, setFill] = useState<FillValues | null>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null") as { id: string; step: number; picks?: unknown } | null;
      if (saved && findWorkflow(saved.id)) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- restoring from storage after mount
        setActiveId(saved.id);
        setLastStep(saved.step ?? 0);
        setPicks(sanitizePicks(saved.picks));
      }
    } catch {
      // Storage unavailable: start with no task.
    }
  }, []);

  useEffect(() => {
    try {
      if (activeId) sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ id: activeId, step: lastStep, picks }));
      else sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore: the task still works for this page view.
    }
  }, [activeId, lastStep, picks]);

  const start = useCallback((id: string) => {
    setActiveId(id);
    setLastStep(0);
    setPicks({});
  }, []);
  const end = useCallback(() => {
    setActiveId(null);
    setPicks({});
  }, []);

  const setPick = useCallback(
    (kind: PickKind, pick: Pick) => {
      if (!activeId) return;
      setPicks((now) =>
        now[kind]?.id === pick.id && now[kind]?.label === pick.label ? now : { ...now, [kind]: { id: pick.id, label: pick.label } },
      );
    },
    [activeId],
  );
  const clearPick = useCallback((kind: PickKind) => {
    setPicks((now) => {
      const next = { ...now };
      delete next[kind];
      return next;
    });
  }, []);
  const requestFill = useCallback((values: FillValues) => setFill(values), []);
  const takeFill = useCallback((kind: PickKind) => {
    setFill((now) => {
      if (!now || now[kind] === undefined) return now;
      const next = { ...now };
      delete next[kind];
      return Object.keys(next).length ? next : null;
    });
  }, []);

  const value = useMemo<WorkflowValue>(
    () => ({ active: findWorkflow(activeId) ?? null, lastStep, start, end, setLastStep, picks, setPick, clearPick, fill, requestFill, takeFill }),
    [activeId, lastStep, start, end, picks, setPick, clearPick, fill, requestFill, takeFill],
  );

  return <WorkflowContext.Provider value={value}>{children}</WorkflowContext.Provider>;
}

export function useWorkflow(): WorkflowValue {
  const value = useContext(WorkflowContext);
  if (!value) throw new Error("useWorkflow must be used inside WorkflowProvider.");
  return value;
}
