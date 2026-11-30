"use client";

import Link from "next/link";
import { AlertCircle, AlertTriangle, ArrowRight, CheckCircle2, Moon, RefreshCw, UserRound } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useTimeZone } from "@/components/TimeZoneContext";
import {
  findingTitle,
  formatWhen,
  lastCheckedAt,
  nextNightlyRun,
  problemAge,
  sampleHref,
  sampleText,
  splitFindings,
} from "@/lib/data-health";
import { useDataHealth } from "./DataHealthContext";
import type { DataHealthFinding } from "@/types/data-health";

export default function NeedsAttention() {
  const { findings, error, running, recheck } = useDataHealth();
  const { timeZone } = useTimeZone();
  return (
    <NeedsAttentionView
      findings={findings}
      error={error}
      running={running}
      onRecheck={recheck}
      timeZone={timeZone}
      now={new Date()}
    />
  );
}

// The nightly data-health checklist. Every check is listed, passing or not, so an admin
// can see what is being watched, when it last ran, and what to do about each problem.
export function NeedsAttentionView({
  findings,
  error,
  running,
  onRecheck,
  timeZone,
  now,
}: {
  findings: DataHealthFinding[] | null;
  error: string | null;
  running: boolean;
  onRecheck: () => void;
  timeZone: string;
  now: Date;
}) {
  const { problems, passing } = splitFindings(findings);
  const last = lastCheckedAt(findings);

  return (
    <Card aria-live="polite" aria-busy={findings === null && !error}>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="text-lg">Data health</CardTitle>
            <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm text-muted-foreground">
              {last?.run_source === "manual" ? (
                <UserRound className="h-3.5 w-3.5" aria-hidden />
              ) : (
                <Moon className="h-3.5 w-3.5" aria-hidden />
              )}
              {last
                ? `${last.run_source === "manual" ? "Checked with Check now" : "Nightly check ran"} ${formatWhen(new Date(last.checked_at), now, timeZone)}`
                : "Checks run automatically every night"}
              <span aria-hidden>·</span>
              Next nightly check {formatWhen(nextNightlyRun(now), now, timeZone)}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={onRecheck} disabled={running}>
            <RefreshCw className={cn("mr-2 h-3.5 w-3.5", running && "animate-spin")} aria-hidden />
            {running ? "Checking…" : "Check now"}
          </Button>
        </div>
        {findings && findings.length > 0 && !error && (
          <div className="flex flex-wrap gap-2 pt-2 text-xs font-medium">
            {problems.length > 0 && (
              <span className="rounded-md bg-destructive/10 px-2.5 py-1 text-destructive">
                {problems.length} {problems.length === 1 ? "needs" : "need"} attention
              </span>
            )}
            <span className="rounded-md bg-green-600/10 px-2.5 py-1 text-green-700 dark:text-green-400">
              {passing.length} of {findings.length} passing
            </span>
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-2">
        {error ? (
          <p role="alert" className="text-sm text-destructive">{error}</p>
        ) : findings === null ? (
          <div className="space-y-2" aria-label="Loading checks">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ) : findings.length === 0 ? (
          <p className="text-sm text-muted-foreground">No checks have run yet. Press Check now to run them.</p>
        ) : (
          <>
            {problems.map((f) => (
              <ProblemRow key={f.check_key} finding={f} now={now} />
            ))}
            {passing.length > 0 && (
              <ul className="space-y-1.5 px-1 pt-1 text-sm text-muted-foreground">
                {passing.map((f) => (
                  <li key={f.check_key} className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" aria-hidden />
                    <span>
                      <span className="sr-only">Passing: </span>
                      {findingTitle(f)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function ProblemRow({ finding: f, now }: { finding: DataHealthFinding; now: Date }) {
  const critical = f.severity === "critical";
  const age = problemAge(f, now);
  const Icon = critical ? AlertCircle : AlertTriangle;

  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-start sm:justify-between",
        critical ? "border-destructive/40" : "border-amber-500/50",
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <Icon
          className={cn("mt-0.5 h-4 w-4 shrink-0", critical ? "text-destructive" : "text-amber-500")}
          aria-label={critical ? "Critical" : "Warning"}
        />
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
            {findingTitle(f)}
            {age && (
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 text-[11px] font-medium",
                  age === "New" ? "bg-amber-500/15 text-amber-700 dark:text-amber-400" : "text-muted-foreground",
                )}
              >
                {age}
              </span>
            )}
          </div>
          <p className="text-sm text-muted-foreground">{f.why_it_matters || f.detail}</p>
          {f.sample_ids.length > 0 && (
            <p className="flex flex-wrap gap-x-2 gap-y-1 text-xs">
              {f.sample_ids.map((id) => {
                const href = sampleHref(f, id);
                return href ? (
                  <Link key={id} href={href} className="text-primary underline-offset-2 hover:underline">
                    {sampleText(f, id)}
                  </Link>
                ) : (
                  <span key={id} className="text-muted-foreground">{sampleText(f, id)}</span>
                );
              })}
            </p>
          )}
          {f.why_it_matters && (
            <details className="text-xs text-muted-foreground">
              <summary className="cursor-pointer select-none hover:text-foreground">How this is checked</summary>
              <p className="mt-1">{f.detail}</p>
            </details>
          )}
        </div>
      </div>
      <Button asChild size="sm" variant="secondary" className="ml-7 shrink-0 self-start sm:ml-0">
        <Link href={f.fix_path}>
          {f.fix_label || "Fix it"}
          <ArrowRight className="ml-1.5 h-3.5 w-3.5" aria-hidden />
        </Link>
      </Button>
    </div>
  );
}
