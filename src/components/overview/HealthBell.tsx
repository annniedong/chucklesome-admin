"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OVERVIEW_HREF } from "@/config/admin-nav";
import { findingTitle } from "@/lib/data-health";
import { useDataHealth } from "./DataHealthContext";

// The header bell lists the same data-health problems as the Overview panel and the
// floating pill. It used to show placeholder notifications.
export default function HealthBell() {
  const { problems, findings, error } = useDataHealth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <Button
        variant="ghost"
        size="icon"
        aria-label={problems.length > 0 ? `${problems.length} problems need attention` : "Notifications"}
        onClick={() => setOpen(!open)}
        className="rounded-lg relative"
      >
        <Bell className="h-4 w-4" />
        {problems.length > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-destructive" />}
      </Button>
      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 origin-top-right overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl focus:outline-none z-50 dark:border-zinc-800 dark:bg-zinc-950 p-4">
          <div className="border-b pb-2 mb-2 dark:border-zinc-800">
            <span className="font-semibold text-xs text-foreground">Data health</span>
          </div>
          {error ? (
            <p className="text-[11px] text-muted-foreground">Health checks are not available yet.</p>
          ) : findings === null ? (
            <p className="text-[11px] text-muted-foreground">Loading…</p>
          ) : problems.length === 0 ? (
            <p className="flex items-center gap-1.5 text-[11px]">
              <CheckCircle2 className="h-3.5 w-3.5 text-green-600" /> All {findings.length} checks passed.
            </p>
          ) : (
            <ul className="space-y-3">
              {problems.map((p) => (
                <li key={p.check_key} className="text-[11px] leading-tight">
                  <Link href={p.fix_path} onClick={() => setOpen(false)} className="font-semibold text-foreground hover:underline">
                    {findingTitle(p)}
                  </Link>
                  <p className="mt-0.5 text-muted-foreground">{p.why_it_matters || p.detail}</p>
                </li>
              ))}
            </ul>
          )}
          <Link href={OVERVIEW_HREF} onClick={() => setOpen(false)} className="mt-3 block text-[10px] text-muted-foreground underline">
            Open the Overview
          </Link>
        </div>
      )}
    </div>
  );
}
