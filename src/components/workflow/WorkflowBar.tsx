"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, ListChecks, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { workflowStepIndex } from "@/config/admin-nav";
import { useWorkflow } from "./WorkflowContext";
import { WorkflowSteps } from "./WorkflowSteps";
import TaskPicks from "./TaskPicks";

// Sits above every page while an admin works through a task from the Overview.
// It shows where they are in the task, what to do on this page, and the way to the
// next step, so they never have to remember the order themselves.
export default function WorkflowBar({ pathname: pathnameOverride }: { pathname?: string } = {}) {
  // The override lets a preview show the bar as it looks on a given page.
  const routerPathname = usePathname();
  const pathname = pathnameOverride ?? routerPathname;
  const router = useRouter();
  const { active, lastStep, setLastStep, end } = useWorkflow();
  const index = active ? workflowStepIndex(active, pathname) : -1;

  useEffect(() => {
    if (index !== -1) setLastStep(index);
  }, [index, setLastStep]);

  if (!active) return null;

  const onStep = index !== -1;
  const shown = onStep ? index : lastStep;
  const step = active.steps[shown];
  const prev = active.steps[shown - 1];
  const next = active.steps[shown + 1];

  return (
    <section
      aria-label={`Task: ${active.label}`}
      className="mb-4 rounded-xl border border-primary/30 bg-primary/5 p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-xs font-medium text-primary">
            <ListChecks className="h-3.5 w-3.5" aria-hidden />
            Task: {active.label}
          </p>
          {onStep ? (
            <p className="mt-0.5 text-sm">
              <span className="font-semibold">
                Step {shown + 1} of {active.steps.length}: {step.label}.
              </span>{" "}
              <span className="text-muted-foreground">{step.does}</span>
            </p>
          ) : (
            <p className="mt-0.5 text-sm text-muted-foreground">
              This page isn&apos;t one of the task&apos;s steps. You were on step {shown + 1}, {step.label}.
            </p>
          )}
        </div>
        <Button variant="ghost" size="sm" onClick={end} className="shrink-0 text-muted-foreground">
          <X className="mr-1 h-3.5 w-3.5" aria-hidden />
          End task
        </Button>
      </div>

      <div className="mx-auto mt-3 max-w-xl">
        <WorkflowSteps steps={active.steps} current={shown} />
      </div>

      <TaskPicks />

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        {onStep && prev ? (
          <Button asChild variant="outline" size="sm">
            <Link href={prev.href}>
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5" aria-hidden />
              Back: {prev.label}
            </Link>
          </Button>
        ) : (
          <span />
        )}
        {!onStep ? (
          <Button asChild size="sm">
            <Link href={step.href}>
              Return to step {shown + 1}: {step.label}
              <ArrowRight className="ml-1.5 h-3.5 w-3.5" aria-hidden />
            </Link>
          </Button>
        ) : next ? (
          <Button asChild size="sm">
            <Link href={next.href}>
              Next: {next.label}
              <ArrowRight className="ml-1.5 h-3.5 w-3.5" aria-hidden />
            </Link>
          </Button>
        ) : (
          <Button
            size="sm"
            onClick={() => {
              end();
              router.push("/overview");
            }}
          >
            <Check className="mr-1.5 h-3.5 w-3.5" aria-hidden />
            Finish task
          </Button>
        )}
      </div>
    </section>
  );
}
