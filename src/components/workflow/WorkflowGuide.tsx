"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ChevronRight, Flag, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { ALL_WORKFLOWS } from "@/config/admin-nav";
import { useWorkflow } from "./WorkflowContext";

const STEP_COLUMNS: Record<number, string> = {
  2: "md:grid-cols-2",
  3: "md:grid-cols-3",
  4: "md:grid-cols-4",
  5: "md:grid-cols-5",
};

// "Start a common task" on the Overview. Pick a task to see its whole route at once:
// each page in order, what you do there, and what you have at the end. "Start this
// task" then puts a step bar on every page until the task is done.
export default function WorkflowGuide() {
  const router = useRouter();
  const { start, active } = useWorkflow();
  const [selectedId, setSelectedId] = useState(ALL_WORKFLOWS[0]?.id);
  const workflow = ALL_WORKFLOWS.find((w) => w.id === selectedId) ?? ALL_WORKFLOWS[0];
  if (!workflow) return null;

  const begin = () => {
    start(workflow.id);
    router.push(workflow.steps[0].href);
  };

  return (
    <section aria-labelledby="tasks-title" className="space-y-3">
      <div>
        <h2 id="tasks-title" className="text-lg font-semibold">Start a common task</h2>
        <p className="text-sm text-muted-foreground">
          Pick a task to see every step in order. Start it, and a step bar will guide you from page to page.
        </p>
      </div>

      <div role="group" aria-label="Tasks" className="flex flex-wrap gap-2">
        {ALL_WORKFLOWS.map((w) => {
          const selected = w.id === workflow.id;
          return (
            <button
              key={w.id}
              type="button"
              aria-pressed={selected}
              onClick={() => setSelectedId(w.id)}
              className={cn(
                "flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm transition-colors",
                selected
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-background text-foreground hover:border-primary/60 hover:bg-accent",
              )}
            >
              <w.section.icon className="h-3.5 w-3.5" aria-hidden />
              {w.label}
            </button>
          );
        })}
      </div>

      <Card>
        <CardContent className="space-y-5 p-5">
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              {workflow.section.label} · {workflow.steps.length} steps
            </p>
            <h3 className="text-base font-semibold">{workflow.label}</h3>
            <p className="text-sm text-muted-foreground">{workflow.description}</p>
          </div>

          <ol className={cn("grid gap-3", STEP_COLUMNS[workflow.steps.length] ?? "md:grid-cols-4")}>
            {workflow.steps.map((step, i) => (
              <li key={step.href} className="relative flex">
                <div className="flex w-full flex-col gap-2 rounded-lg border bg-muted/30 p-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
                      {i + 1}
                    </span>
                    <span className="text-sm font-semibold">{step.label}</span>
                  </div>
                  <p className="flex-1 text-sm text-muted-foreground">{step.does}</p>
                  <Link
                    href={step.href}
                    className="inline-flex items-center gap-1 self-start text-xs font-medium text-primary underline-offset-2 hover:underline"
                  >
                    Open this page
                    <ArrowRight className="h-3 w-3" aria-hidden />
                  </Link>
                </div>
                {i < workflow.steps.length - 1 && (
                  <ChevronRight
                    aria-hidden
                    className="absolute -right-3 top-1/2 z-10 hidden h-5 w-5 -translate-y-1/2 rounded-full bg-background text-muted-foreground md:block"
                  />
                )}
              </li>
            ))}
          </ol>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <p className="flex items-center gap-2 text-sm">
              <Flag className="h-4 w-4 shrink-0 text-primary" aria-hidden />
              <span>
                <span className="font-medium">When you&apos;re done: </span>
                <span className="text-muted-foreground">{workflow.outcome}</span>
              </span>
            </p>
            <Button onClick={begin}>
              <Play className="mr-1.5 h-3.5 w-3.5" aria-hidden />
              {active?.id === workflow.id ? "Restart this task" : "Start this task"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
