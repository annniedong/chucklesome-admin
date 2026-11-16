"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AlertTriangle, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { OVERVIEW_HREF } from "@/config/admin-nav";
import { useDataHealth } from "./DataHealthContext";

// Floats at the bottom-right of every page so a problem is visible without opening
// the Overview. It stays out of the way: hidden while all is well, while the checks
// are not installed, and on the Overview, where the full panel is already on screen.
export default function NeedsAttentionPill() {
  const pathname = usePathname();
  const { problems, error } = useDataHealth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  if (error || problems.length === 0 || pathname === OVERVIEW_HREF) return null;

  const critical = problems.some((p) => p.severity === "critical");

  return (
    <div ref={ref} className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2">
      {open && (
        <div
          role="dialog"
          aria-label="Needs attention"
          className="w-80 rounded-xl border bg-background p-3 shadow-xl"
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-semibold">Needs attention</span>
            <button
              type="button"
              aria-label="Close"
              onClick={() => setOpen(false)}
              className="rounded p-1 hover:bg-muted"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <ul className="space-y-2">
            {problems.map((p) => (
              <li key={p.check_key} className="flex items-center justify-between gap-3 text-sm">
                <span>
                  {p.title} <span className="text-muted-foreground">({p.affected_count.toLocaleString()})</span>
                </span>
                <Link
                  href={p.fix_path}
                  onClick={() => setOpen(false)}
                  className="shrink-0 rounded-md border px-2 py-1 text-xs hover:bg-accent"
                >
                  Fix it
                </Link>
              </li>
            ))}
          </ul>
          <Link
            href={OVERVIEW_HREF}
            onClick={() => setOpen(false)}
            className="mt-3 block text-xs text-muted-foreground underline"
          >
            See all checks on the Overview
          </Link>
        </div>
      )}
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium text-white shadow-lg",
          critical ? "bg-destructive" : "bg-amber-500",
        )}
      >
        <AlertTriangle className="h-4 w-4" />
        {problems.length} {problems.length === 1 ? "problem needs" : "problems need"} attention
      </button>
    </div>
  );
}
