"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { findWorkflow, type ALL_WORKFLOWS } from "@/config/admin-nav";

type ActiveWorkflow = (typeof ALL_WORKFLOWS)[number];

type WorkflowValue = {
  // The task the admin pressed "Start this task" on, if any.
  active: ActiveWorkflow | null;
  // The last step page the admin was on, so the bar can lead back to it.
  lastStep: number;
  start: (id: string) => void;
  end: () => void;
  setLastStep: (index: number) => void;
};

const STORAGE_KEY = "crackd.activeWorkflow";

const WorkflowContext = createContext<WorkflowValue | null>(null);

// Remembers the task an admin is working through for this browser tab, so the step
// bar can follow them from page to page. Storage is a convenience: if it is blocked,
// the task simply lasts until the page reloads.
export function WorkflowProvider({ children }: { children: ReactNode }) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [lastStep, setLastStep] = useState(0);

  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null") as { id: string; step: number } | null;
      if (saved && findWorkflow(saved.id)) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- restoring from storage after mount
        setActiveId(saved.id);
        setLastStep(saved.step ?? 0);
      }
    } catch {
      // Storage unavailable: start with no task.
    }
  }, []);

  useEffect(() => {
    try {
      if (activeId) sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ id: activeId, step: lastStep }));
      else sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore: the task still works for this page view.
    }
  }, [activeId, lastStep]);

  const start = useCallback((id: string) => {
    setActiveId(id);
    setLastStep(0);
  }, []);
  const end = useCallback(() => setActiveId(null), []);

  const value = useMemo<WorkflowValue>(
    () => ({ active: findWorkflow(activeId) ?? null, lastStep, start, end, setLastStep }),
    [activeId, lastStep, start, end],
  );

  return <WorkflowContext.Provider value={value}>{children}</WorkflowContext.Provider>;
}

export function useWorkflow(): WorkflowValue {
  const value = useContext(WorkflowContext);
  if (!value) throw new Error("useWorkflow must be used inside WorkflowProvider.");
  return value;
}
