"use client";

import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowUp, Check, Loader2, MessageCircleQuestion, RotateCcw, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { findWorkflow, navItemForPath } from "@/config/admin-nav";
import { parseInline, type AssistantReply, type ChatMessage, type FillOffer, type PendingAction } from "@/lib/assistant";
import { FILL_PAGES } from "@/lib/picks";
import { useWorkflow } from "@/components/workflow/WorkflowContext";
import { useDataHealth } from "@/components/overview/DataHealthContext";

type Entry = ChatMessage & {
  pending?: PendingAction;
  // What happened to the pending action: confirmed and ran, or cancelled.
  resolved?: "done" | "cancelled";
  startTask?: string;
  fill?: FillOffer;
  error?: boolean;
};

const STORAGE_KEY = "crackd.assistantChat";

// Starter questions. The page-specific one only appears on a page the console knows.
function suggestions(pageLabel?: string) {
  return [
    "What needs attention right now?",
    "Did any caption jobs fail this week?",
    "How do I run a study?",
    pageLabel ? `What is the ${pageLabel} page for?` : "Where do I add new images?",
  ];
}

/** Renders the assistant's reply: paragraphs, "- " bullet lists, **bold** and in-console links. */
function Reply({ text, onNavigate }: { text: string; onNavigate: () => void }) {
  const inline = (line: string) =>
    parseInline(line).map((part, i) =>
      part.kind === "bold" ? (
        <strong key={i}>{part.text}</strong>
      ) : part.kind === "code" ? (
        <code key={i} className="break-all rounded bg-background/70 px-1 py-0.5 font-mono text-[12px]">
          {part.text}
        </code>
      ) : part.kind === "link" ? (
        <Link key={i} href={part.href} onClick={onNavigate} className="font-medium text-primary underline underline-offset-2">
          {part.text}
        </Link>
      ) : (
        <Fragment key={i}>{part.text}</Fragment>
      ),
    );
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (!list.length) return;
    blocks.push(
      <ul key={blocks.length} className="list-disc space-y-1 pl-5">
        {list.map((item, i) => (
          <li key={i}>{inline(item)}</li>
        ))}
      </ul>,
    );
    list = [];
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const bullet = /^[-*•]\s+(.*)$/.exec(line) ?? /^\d+[.)]\s+(.*)$/.exec(line);
    if (bullet) {
      list.push(bullet[1]);
      continue;
    }
    flush();
    if (line) blocks.push(<p key={blocks.length}>{inline(line.replace(/^#+\s*/, ""))}</p>);
  }
  flush();
  return <div className="space-y-2">{blocks}</div>;
}

// The help assistant: a small round button in the bottom-right corner that opens a
// chat window above it. The window does not block the page, so an admin can follow
// its links and keep chatting. On phones it fills the screen below the header.
export default function Assistant() {
  const pathname = usePathname();
  const router = useRouter();
  const workflow = useWorkflow();
  const health = useDataHealth();
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [mounted, setMounted] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // The chat lasts for this browser tab, so moving between pages keeps it.
  useEffect(() => {
    // Saved chat is read only after mount, so the server and first render match.
    setMounted(true);
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null") as { entries: Entry[]; open: boolean } | null;
      if (saved && Array.isArray(saved.entries)) {
        setEntries(saved.entries);
        setOpen(!!saved.open);
      }
    } catch {
      // Storage unavailable: start with an empty chat.
    }
  }, []);
  useEffect(() => {
    if (!mounted) return;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ entries: entries.slice(-40), open }));
    } catch {
      // Ignore: the chat still works for this page view.
    }
  }, [entries, open, mounted]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [entries, busy, open]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const post = useCallback(
    async (history: Entry[], confirm?: PendingAction): Promise<AssistantReply> => {
      const messages: ChatMessage[] = history.filter((e) => !e.error).map(({ role, text }) => ({ role, text }));
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages,
          pathname,
          taskId: workflow.active?.id,
          picks: workflow.picks,
          ...(confirm ? { confirm: { name: confirm.name, args: confirm.args } } : {}),
        }),
      });
      const body = (await response.json().catch(() => null)) as (AssistantReply & { error?: string }) | null;
      if (!response.ok || !body) throw new Error(body?.error ?? "Something went wrong. Try again.");
      return body;
    },
    [pathname, workflow.active?.id, workflow.picks],
  );

  const ask = async (question: string) => {
    const text = question.trim();
    if (!text || busy) return;
    // An unanswered confirm card is dropped once the admin moves on.
    const history: Entry[] = [
      ...entries.map((e) => (e.pending && !e.resolved ? { ...e, resolved: "cancelled" as const } : e)),
      { role: "user", text },
    ];
    setEntries(history);
    setDraft("");
    setBusy(true);
    try {
      const result = await post(history);
      setEntries((now) => [...now, { role: "assistant", text: result.reply, pending: result.pending, startTask: result.startTask, fill: result.fill }]);
    } catch (e) {
      setEntries((now) => [...now, { role: "assistant", text: e instanceof Error ? e.message : "Something went wrong.", error: true }]);
    } finally {
      setBusy(false);
    }
  };

  const resolve = async (index: number, confirmed: boolean) => {
    const entry = entries[index];
    if (!entry?.pending || entry.resolved || busy) return;
    const marked = entries.map((e, i) => (i === index ? { ...e, resolved: confirmed ? ("done" as const) : ("cancelled" as const) } : e));
    if (!confirmed) {
      setEntries([...marked, { role: "assistant", text: "Cancelled. Nothing was changed." }]);
      return;
    }
    setEntries(marked);
    setBusy(true);
    try {
      const result = await post(marked, entry.pending);
      setEntries((now) => [...now, { role: "assistant", text: result.reply }]);
      if (entry.pending.name === "run_data_health_check") void health.refresh();
      // Let the page on screen pick up the change.
      router.refresh();
    } catch (e) {
      setEntries((now) =>
        now
          .map((x, i) => (i === index ? { ...x, resolved: undefined } : x))
          .concat({ role: "assistant", text: e instanceof Error ? e.message : "The action failed.", error: true }),
      );
    } finally {
      setBusy(false);
    }
  };

  const startTask = (id: string) => {
    const task = findWorkflow(id);
    if (!task) return;
    workflow.start(id);
    router.push(task.steps[0].href);
  };

  const openFilled = (offer: FillOffer) => {
    workflow.requestFill(offer.values);
    router.push(FILL_PAGES[offer.page].href);
    closeOnSmall();
  };

  const page = pathname ? navItemForPath(pathname) : undefined;
  const closeOnSmall = () => {
    if (window.matchMedia("(max-width: 639px)").matches) setOpen(false);
  };

  const panel = (
    <aside
      role="complementary"
      aria-label="Help assistant"
      className="fixed inset-x-0 bottom-0 top-14 z-50 flex flex-col overflow-hidden border-t bg-background shadow-2xl sm:inset-x-auto sm:bottom-20 sm:right-4 sm:top-auto sm:h-[min(560px,calc(100vh-9.5rem))] sm:w-[380px] sm:rounded-2xl sm:border"
    >
      <div className="flex items-start justify-between gap-2 border-b px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold">Help</h2>
          <p className="text-xs text-muted-foreground">Ask how to do something, or what is going on. Changes always ask you first.</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {entries.length > 0 && (
            <Button variant="ghost" size="sm" className="h-8 px-2 text-xs" onClick={() => setEntries([])} disabled={busy}>
              <RotateCcw className="mr-1 h-3.5 w-3.5" /> New chat
            </Button>
          )}
          <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Close help" onClick={() => setOpen(false)}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4 text-sm" aria-live="polite">
        {entries.length === 0 && (
          <div className="space-y-3">
            <p className="text-muted-foreground">
              I can find the right page, explain what you see, look up jobs, studies and data health, and make a few changes after you confirm.
            </p>
            <div className="flex flex-col items-start gap-2">
              {suggestions(page?.label).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void ask(s)}
                  className="rounded-full border bg-muted/40 px-3 py-1.5 text-left text-xs hover:bg-muted"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {entries.map((entry, i) =>
          entry.role === "user" ? (
            <div key={i} className="flex justify-end">
              <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-primary px-3 py-2 text-primary-foreground">{entry.text}</div>
            </div>
          ) : (
            <div key={i} className="max-w-[92%] space-y-2">
              <div
                className={cn(
                  "rounded-2xl rounded-bl-sm px-3 py-2 leading-relaxed",
                  entry.error ? "border border-destructive/40 bg-destructive/5 text-destructive" : "bg-muted/60",
                )}
              >
                <Reply text={entry.text} onNavigate={closeOnSmall} />
              </div>

              {entry.startTask && findWorkflow(entry.startTask) && (
                <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => startTask(entry.startTask!)}>
                  Start task: {findWorkflow(entry.startTask)!.label}
                </Button>
              )}

              {entry.fill && (
                <Button
                  size="sm"
                  className="h-auto min-h-8 whitespace-normal py-1.5 text-left text-xs"
                  onClick={() => openFilled(entry.fill!)}
                >
                  {entry.fill.label}
                </Button>
              )}

              {entry.pending && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs dark:border-amber-700 dark:bg-amber-950/40">
                  <p className="mb-1 flex items-center gap-1.5 font-semibold text-amber-900 dark:text-amber-200">
                    <ShieldCheck className="h-3.5 w-3.5" /> This will change data
                  </p>
                  <p className="mb-2 text-amber-950 dark:text-amber-100">{entry.pending.summary}</p>
                  {entry.resolved === "done" ? (
                    <p className="flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                      <Check className="h-3.5 w-3.5" /> Confirmed
                    </p>
                  ) : entry.resolved === "cancelled" ? (
                    <p className="text-muted-foreground">Not done</p>
                  ) : (
                    <div className="flex gap-2">
                      <Button size="sm" className="h-7 text-xs" onClick={() => void resolve(i, true)} disabled={busy}>
                        {entry.pending.confirmLabel}
                      </Button>
                      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => void resolve(i, false)} disabled={busy}>
                        Cancel
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ),
        )}

        {busy && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Looking into it…
          </div>
        )}
      </div>

      <form
        className="border-t p-3"
        onSubmit={(e) => {
          e.preventDefault();
          void ask(draft);
        }}
      >
        <div className="flex items-end gap-2 rounded-xl border bg-background px-3 py-2 focus-within:ring-2 focus-within:ring-ring">
          <textarea
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void ask(draft);
              }
            }}
            rows={1}
            maxLength={2000}
            placeholder="Ask a question…"
            aria-label="Ask the help assistant"
            className="max-h-32 min-h-[1.5rem] flex-1 resize-none bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          <Button type="submit" size="icon" className="h-7 w-7 shrink-0 rounded-lg" disabled={busy || !draft.trim()} aria-label="Send">
            <ArrowUp className="h-4 w-4" />
          </Button>
        </div>
        <p className="mt-1.5 text-[11px] text-muted-foreground">Answers come from AI and live data. Check before acting on them.</p>
      </form>
    </aside>
  );

  return (
    <>
      {open && panel}
      {/* On phones the open window covers the corner, and has its own close button. */}
      <Button
        size="icon"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={open ? "Close help" : "Open help"}
        title="Help"
        className={cn("fixed bottom-4 right-4 z-50 h-12 w-12 rounded-full shadow-lg [&_svg]:size-6", open && "hidden sm:inline-flex")}
      >
        {open ? <X /> : <MessageCircleQuestion />}
      </Button>
    </>
  );
}
