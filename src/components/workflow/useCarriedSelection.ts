"use client";

import { useEffect, useRef } from "react";
import type { PickKind } from "@/lib/picks";
import { useWorkflow } from "./WorkflowContext";

type Option = { id: number; label: string };

// Connects one selector on a page to the task's picks:
//  1. applies a choice the help assistant asked for,
//  2. otherwise pre-selects what was picked earlier in the task, if nothing is selected,
//  3. remembers whatever the admin selects, for the later steps.
export function useCarriedSelection({
  kind,
  ready,
  options,
  selectedId,
  select,
}: {
  kind: PickKind;
  // The options are loaded and the page can take a selection.
  ready: boolean;
  options: Option[];
  selectedId: number | null;
  select: (id: number) => void;
}) {
  const { active, picks, setPick, fill, takeFill } = useWorkflow();
  const restored = useRef(false);
  const requested = fill?.[kind];
  const label = options.find((o) => o.id === selectedId)?.label;

  useEffect(() => {
    if (!ready || requested === undefined) return;
    restored.current = true;
    // Flavor 0 stands for "current humor mix", which is not in the option list.
    if (requested === 0 || options.some((o) => o.id === requested)) select(requested);
    takeFill(kind);
    // Runs when a request arrives; options and select are read at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, requested]);

  useEffect(() => {
    if (!ready || restored.current) return;
    restored.current = true;
    const saved = picks[kind];
    if (selectedId === null && saved && options.some((o) => o.id === saved.id)) select(saved.id);
    // Only once, when the page first becomes ready.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // Keyed on the selection, so "Forget" in the step bar is not undone while the page sits still.
  useEffect(() => {
    if (ready && selectedId !== null && label) setPick(kind, { id: selectedId, label });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, selectedId, label, active?.id]);
}
