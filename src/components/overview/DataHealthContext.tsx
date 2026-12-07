"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { DataHealthService } from "@/services/data-health.service";
import type { DataHealthFinding } from "@/types/data-health";
import { splitFindings } from "@/lib/data-health";

type DataHealthValue = {
  findings: DataHealthFinding[] | null;
  // Findings with something wrong, critical first.
  problems: DataHealthFinding[];
  error: string | null;
  running: boolean;
  recheck: () => Promise<void>;
  // Reload the stored results without running the checks (after the help assistant ran them).
  refresh: () => Promise<void>;
};

const REFRESH_MS = 5 * 60 * 1000;

const DataHealthContext = createContext<DataHealthValue | null>(null);

// One copy of the data-health findings for the whole console, so the Overview panel,
// the floating pill and the header bell always agree.
export function DataHealthProvider({ children }: { children: ReactNode }) {
  const [findings, setFindings] = useState<DataHealthFinding[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  const load = useCallback(async () => {
    try {
      setFindings(await DataHealthService.list());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load data health.");
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  const recheck = useCallback(async () => {
    setRunning(true);
    try {
      await DataHealthService.runNow();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to run the checks.");
    } finally {
      setRunning(false);
    }
  }, [load]);

  const value = useMemo<DataHealthValue>(() => {
    const { problems } = splitFindings(findings);
    return { findings, problems, error, running, recheck, refresh: load };
  }, [findings, error, running, recheck, load]);

  return <DataHealthContext.Provider value={value}>{children}</DataHealthContext.Provider>;
}

export function useDataHealth(): DataHealthValue {
  const value = useContext(DataHealthContext);
  if (!value) throw new Error("useDataHealth must be used inside DataHealthProvider.");
  return value;
}
