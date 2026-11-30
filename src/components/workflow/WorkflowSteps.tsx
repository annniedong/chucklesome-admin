import Link from "next/link";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { WorkflowStep } from "@/config/admin-nav";

// A compact row of numbered steps joined by a line: done steps are ticked, the current
// step is filled, later steps are outlined. Each step links to its page.
export function WorkflowSteps({
  steps,
  current,
  onNavigate,
}: {
  steps: WorkflowStep[];
  // Index of the step being shown or worked on; -1 for none.
  current: number;
  onNavigate?: (index: number) => void;
}) {
  return (
    <ol className="flex w-full items-start">
      {steps.map((step, i) => {
        const state = current === -1 ? "todo" : i < current ? "done" : i === current ? "current" : "todo";
        return (
          <li key={step.href} className="relative flex flex-1 flex-col items-center text-center">
            {i > 0 && (
              <span
                aria-hidden
                className={cn(
                  "absolute right-1/2 top-3 h-0.5 w-full -translate-y-1/2",
                  state === "todo" ? "bg-border" : "bg-primary",
                )}
              />
            )}
            <Link
              href={step.href}
              onClick={() => onNavigate?.(i)}
              aria-current={state === "current" ? "step" : undefined}
              className="group relative z-10 flex flex-col items-center gap-1 rounded-md px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span
                className={cn(
                  "flex h-6 w-6 items-center justify-center rounded-full border-2 text-[11px] font-semibold transition-colors",
                  state === "done" && "border-primary bg-primary text-primary-foreground",
                  state === "current" && "border-primary bg-primary text-primary-foreground ring-4 ring-primary/20",
                  state === "todo" && "border-border bg-background text-muted-foreground group-hover:border-primary",
                )}
              >
                {state === "done" ? <Check className="h-3.5 w-3.5" aria-hidden /> : i + 1}
              </span>
              <span
                className={cn(
                  "text-xs leading-tight",
                  state === "current" ? "font-semibold text-foreground" : "text-muted-foreground group-hover:text-foreground",
                )}
              >
                {step.label}
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
