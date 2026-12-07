"use client";

import { useState } from "react";
import { Check, Copy, X } from "lucide-react";
import { PICK_KINDS, PICK_LABELS } from "@/lib/picks";
import { useWorkflow } from "./WorkflowContext";

// The study, image set and flavor picked so far in this task. Later steps pre-select
// them; each can also be copied (to paste into a search) or forgotten.
export default function TaskPicks() {
  const { picks, clearPick } = useWorkflow();
  const [copied, setCopied] = useState<string | null>(null);
  const kinds = PICK_KINDS.filter((kind) => picks[kind]);
  if (!kinds.length) return null;

  const copy = async (kind: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      setTimeout(() => setCopied((now) => (now === kind ? null : now)), 1500);
    } catch {
      // Clipboard blocked: the name is on screen to select by hand.
    }
  };

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
      <span className="text-muted-foreground">Carrying to the next steps:</span>
      {kinds.map((kind) => {
        const pick = picks[kind]!;
        return (
          <span key={kind} className="inline-flex max-w-full items-center gap-1 rounded-full border bg-background py-1 pl-3 pr-1">
            <span className="text-muted-foreground">{PICK_LABELS[kind]}:</span>
            <span className="max-w-[16rem] truncate font-medium" title={`${pick.label} (ID ${pick.id})`}>
              {pick.label}
            </span>
            <button
              type="button"
              onClick={() => void copy(kind, pick.label)}
              aria-label={`Copy ${PICK_LABELS[kind].toLowerCase()} name`}
              title="Copy name"
              className="rounded-full p-1 hover:bg-muted"
            >
              {copied === kind ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
            </button>
            <button
              type="button"
              onClick={() => clearPick(kind)}
              aria-label={`Forget ${PICK_LABELS[kind].toLowerCase()}`}
              title="Forget"
              className="rounded-full p-1 hover:bg-muted"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        );
      })}
    </div>
  );
}
