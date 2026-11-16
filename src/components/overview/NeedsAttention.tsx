"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useTimeZone } from "@/components/TimeZoneContext";
import { DataHealthService } from "@/services/data-health.service";
import type { DataHealthFinding } from "@/types/data-health";

export default function NeedsAttention() {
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
  }, [load]);

  const recheck = async () => {
    setRunning(true);
    try {
      await DataHealthService.runNow();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to run the checks.");
    } finally {
      setRunning(false);
    }
  };

  return <NeedsAttentionView findings={findings} error={error} running={running} onRecheck={recheck} />;
}

export function NeedsAttentionView({
  findings,
  error,
  running,
  onRecheck,
}: {
  findings: DataHealthFinding[] | null;
  error: string | null;
  running: boolean;
  onRecheck: () => void;
}) {
  const { timeZone } = useTimeZone();
  const problems = (findings ?? [])
    .filter((f) => f.affected_count > 0)
    .sort((a, b) => Number(b.severity === "critical") - Number(a.severity === "critical"));
  const checkedAt = findings?.reduce<string | null>(
    (latest, f) => (!latest || f.checked_at > latest ? f.checked_at : latest),
    null,
  );

  return (
    <Card aria-live="polite">
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle>Needs attention</CardTitle>
            <CardDescription>
              {checkedAt
                ? `Checked nightly. Last run ${new Date(checkedAt).toLocaleString(undefined, { timeZone })}.`
                : "Checked nightly for problems that are easy to miss."}
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={onRecheck} disabled={running}>
            <RefreshCw className={`mr-2 h-3.5 w-3.5 ${running ? "animate-spin" : ""}`} />
            {running ? "Checking…" : "Check now"}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {error ? (
          <p role="alert" className="text-sm text-destructive">{error}</p>
        ) : findings === null ? (
          <p className="text-sm text-muted-foreground">Loading checks…</p>
        ) : problems.length === 0 ? (
          <p className="flex items-center gap-2 text-sm">
            <CheckCircle2 className="h-4 w-4 text-green-600" />
            All {findings.length} checks passed. Nothing needs attention.
          </p>
        ) : (
          problems.map((f) => (
            <div key={f.check_key} className="flex items-center justify-between gap-4 rounded-lg border p-3">
              <div className="flex items-start gap-3">
                <AlertTriangle
                  className={`mt-0.5 h-4 w-4 shrink-0 ${f.severity === "critical" ? "text-destructive" : "text-amber-500"}`}
                />
                <div>
                  <div className="flex items-center gap-2 text-sm font-medium">
                    {f.title} <Badge variant="secondary">{f.affected_count.toLocaleString()}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{f.detail}</p>
                  {f.sample_ids.length > 0 && (
                    <p className="mt-1 text-xs text-muted-foreground">e.g. {f.sample_ids.join(", ")}</p>
                  )}
                </div>
              </div>
              <Button asChild size="sm" variant="secondary">
                <Link href={f.fix_path}>Fix it</Link>
              </Button>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
