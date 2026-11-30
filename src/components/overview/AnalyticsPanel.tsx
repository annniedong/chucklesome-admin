"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Check, ChevronDown, ChevronUp, Minus, RotateCcw, SlidersHorizontal } from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { OverviewChart } from "@/components/chart/OverviewChart";
import { useTimeZone } from "@/components/TimeZoneContext";
import { cn } from "@/lib/utils";
import {
  DEFAULT_SETTINGS,
  MAX_CARDS,
  METRICS,
  RANGES,
  buckets,
  changeText,
  metricById,
  moveItem,
  periods,
  sanitizeSettings,
  type AnalyticsSettings,
  type MetricDef,
  type RangeDays,
} from "@/lib/analytics";
import { AnalyticsService } from "@/services/analytics.service";

// Per-browser layout choice for each admin. If storage is blocked the defaults are used.
const STORAGE_KEY = "crackd.overviewAnalytics";

type CardData = { total: number; current: number; previous: number } | "error";

export default function AnalyticsPanel() {
  const { timeZone } = useTimeZone();
  const [settings, setSettings] = useState<AnalyticsSettings>(DEFAULT_SETTINGS);
  const [customizing, setCustomizing] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restoring the saved layout after mount
      if (saved) setSettings(sanitizeSettings(JSON.parse(saved)));
    } catch {
      // Keep the defaults.
    }
  }, []);

  const update = (next: Partial<AnalyticsSettings>) => {
    setSettings((prev) => {
      const merged = sanitizeSettings({ ...prev, ...next });
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
      } catch {
        // The change still applies until the page reloads.
      }
      return merged;
    });
  };

  const rangeLabel = `last ${settings.range} days`;

  return (
    <section aria-labelledby="analytics-title" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="analytics-title" className="text-lg font-semibold">Analytics</h2>
          <p className="text-sm text-muted-foreground">
            Totals, what&apos;s new in the {rangeLabel}, and the change from the {settings.range} days before.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Time range" className="flex rounded-lg border p-0.5">
            {RANGES.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={settings.range === r}
                onClick={() => update({ range: r })}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                  settings.range === r ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {r} days
              </button>
            ))}
          </div>
          <Button variant={customizing ? "secondary" : "outline"} size="sm" onClick={() => setCustomizing((v) => !v)} aria-expanded={customizing}>
            <SlidersHorizontal className="mr-1.5 h-3.5 w-3.5" aria-hidden />
            {customizing ? "Done" : "Customize"}
          </Button>
        </div>
      </div>

      {customizing && <CustomizePanel settings={settings} onChange={update} />}

      {settings.metrics.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {settings.metrics.map((id) => {
            const metric = metricById(id);
            return metric ? <MetricCard key={id} metric={metric} range={settings.range} /> : null;
          })}
        </div>
      ) : (
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          No metrics are shown. Press Customize to choose some.
        </p>
      )}

      <TrendChart
        metric={metricById(settings.chartMetric)!}
        range={settings.range}
        timeZone={timeZone}
        onMetricChange={(chartMetric) => update({ chartMetric })}
      />

      {settings.showWeekdayChart && <OverviewChart />}
    </section>
  );
}

function MetricCard({ metric, range }: { metric: MetricDef; range: RangeDays }) {
  const [data, setData] = useState<CardData | null>(null);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- show loading while the range changes
    setData(null);
    const { current, previous } = periods(range, new Date());
    Promise.all([
      AnalyticsService.count(metric),
      AnalyticsService.count(metric, current),
      AnalyticsService.count(metric, previous),
    ])
      .then(([total, cur, prev]) => !cancelled && setData({ total, current: cur, previous: prev }))
      .catch((e) => {
        console.error(e);
        if (!cancelled) setData("error");
      });
    return () => {
      cancelled = true;
    };
  }, [metric, range]);

  const change = data && data !== "error" ? changeText(data.current, data.previous) : null;
  const ChangeIcon = change?.direction === "up" ? ArrowUp : change?.direction === "down" ? ArrowDown : Minus;

  return (
    <Card className="w-full">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          <Link href={metric.href} className="hover:text-foreground hover:underline" title={metric.description}>
            {metric.label}
          </Link>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-1">
        {data === null ? (
          <>
            <Skeleton className="h-9 w-24" />
            <Skeleton className="h-4 w-32" />
          </>
        ) : data === "error" ? (
          <p className="text-sm text-muted-foreground">Couldn&apos;t load this metric.</p>
        ) : (
          <>
            <p className="text-3xl font-semibold tracking-tight">{data.total.toLocaleString()}</p>
            <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
              <span>+{data.current.toLocaleString()} in the last {range} days</span>
              {change && (
                <span
                  title={`${data.previous.toLocaleString()} in the ${range} days before`}
                  className={cn(
                    "inline-flex items-center gap-0.5 font-medium",
                    change.direction === "up" && "text-green-600 dark:text-green-400",
                    change.direction === "down" && "text-destructive",
                  )}
                >
                  <ChangeIcon className="h-3 w-3" aria-hidden />
                  {change.text}
                </span>
              )}
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function TrendChart({
  metric,
  range,
  timeZone,
  onMetricChange,
}: {
  metric: MetricDef;
  range: RangeDays;
  timeZone: string;
  onMetricChange: (id: string) => void;
}) {
  const [points, setPoints] = useState<{ label: string; count: number }[] | null>(null);
  const [failed, setFailed] = useState(false);
  const chartConfig = useMemo(
    () => ({ count: { label: metric.label, color: "hsl(var(--chart-1))" } }) satisfies ChartConfig,
    [metric.label],
  );

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- show loading while inputs change
    setPoints(null);
    setFailed(false);
    const bs = buckets(range, new Date(), timeZone);
    Promise.all(bs.map((b) => AnalyticsService.count(metric, b)))
      .then((counts) => !cancelled && setPoints(bs.map((b, i) => ({ label: b.label, count: counts[i] }))))
      .catch((e) => {
        console.error(e);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [metric, range, timeZone]);

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="text-base">{metric.label} over time</CardTitle>
            <CardDescription>
              New {metric.unit} per {range === 90 ? "week" : "day"}, last {range} days.
            </CardDescription>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">Chart</span>
            <select
              value={metric.id}
              onChange={(e) => onMetricChange(e.target.value)}
              className="h-8 rounded-md border bg-background px-2 text-sm"
            >
              {METRICS.map((m) => (
                <option key={m.id} value={m.id}>{m.label}</option>
              ))}
            </select>
          </label>
        </div>
      </CardHeader>
      <CardContent>
        {failed ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Couldn&apos;t load this chart.</p>
        ) : points === null ? (
          <Skeleton className="h-[240px] w-full" />
        ) : (
          <ChartContainer config={chartConfig} className="h-[240px] w-full">
            <BarChart accessibilityLayer data={points} margin={{ left: 4, right: 4 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={16} />
              <YAxis tickLine={false} axisLine={false} width={40} allowDecimals={false} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey="count" fill="var(--color-count)" radius={4} />
            </BarChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}

function CustomizePanel({
  settings,
  onChange,
}: {
  settings: AnalyticsSettings;
  onChange: (next: Partial<AnalyticsSettings>) => void;
}) {
  const shown = settings.metrics;
  const hidden = METRICS.filter((m) => !shown.includes(m.id));
  const full = shown.length >= MAX_CARDS;

  return (
    <Card className="border-primary/40">
      <CardContent className="grid gap-6 p-4 md:grid-cols-2">
        <div>
          <p className="text-sm font-semibold">Shown, in order</p>
          <p className="mb-2 text-xs text-muted-foreground">Up to {MAX_CARDS} cards. Use the arrows to reorder.</p>
          {shown.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing yet. Add metrics from the list.</p>
          ) : (
            <ul className="space-y-1">
              {shown.map((id, i) => {
                const m = metricById(id)!;
                return (
                  <li key={id} className="flex items-center gap-2 rounded-md border px-2 py-1.5 text-sm">
                    <span className="flex-1">{m.label}</span>
                    <IconButton label={`Move ${m.label} up`} disabled={i === 0} onClick={() => onChange({ metrics: moveItem(shown, id, -1) })}>
                      <ChevronUp className="h-3.5 w-3.5" />
                    </IconButton>
                    <IconButton label={`Move ${m.label} down`} disabled={i === shown.length - 1} onClick={() => onChange({ metrics: moveItem(shown, id, 1) })}>
                      <ChevronDown className="h-3.5 w-3.5" />
                    </IconButton>
                    <button
                      type="button"
                      onClick={() => onChange({ metrics: shown.filter((x) => x !== id) })}
                      className="rounded px-1.5 py-0.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      Hide
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div>
          <p className="text-sm font-semibold">More metrics</p>
          <p className="mb-2 text-xs text-muted-foreground">
            {full ? `Hide a card to add another (limit ${MAX_CARDS}).` : "Add any of these as a card."}
          </p>
          <ul className="space-y-1">
            {hidden.map((m) => (
              <li key={m.id} className="flex items-center gap-2 rounded-md px-2 py-1 text-sm hover:bg-muted/50">
                <span className="flex-1">
                  {m.label}
                  <span className="block text-xs text-muted-foreground">{m.description}</span>
                </span>
                <button
                  type="button"
                  disabled={full}
                  onClick={() => onChange({ metrics: [...shown, m.id] })}
                  className="rounded border px-2 py-0.5 text-xs hover:bg-accent disabled:opacity-50"
                >
                  Add
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3 md:col-span-2">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={settings.showWeekdayChart}
              onChange={(e) => onChange({ showWeekdayChart: e.target.checked })}
              className="h-4 w-4"
            />
            Also show &quot;Shares by day of the week&quot;
          </label>
          <Button variant="ghost" size="sm" onClick={() => onChange(DEFAULT_SETTINGS)}>
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden />
            Reset to default
          </Button>
        </div>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground md:col-span-2">
          <Check className="h-3.5 w-3.5" aria-hidden />
          Changes save automatically in this browser.
        </p>
      </CardContent>
    </Card>
  );
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
    >
      {children}
    </button>
  );
}
