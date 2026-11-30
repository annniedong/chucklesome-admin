// Customizable Overview analytics: the metrics an admin can show, the time ranges,
// and the date maths. Everything here is pure, so it can be tested without Supabase.

export type MetricDef = {
  id: string
  label: string
  // What one row means, for the card's "+12 new …" line.
  unit: string
  description: string
  table: string
  timeColumn: string
  // Page where the records live.
  href: string
}

export const METRICS: MetricDef[] = [
  { id: 'users', label: 'Users', unit: 'users', description: 'Accounts created.', table: 'profiles', timeColumn: 'created_datetime_utc', href: '/users' },
  { id: 'captions', label: 'Captions', unit: 'captions', description: 'Captions written, by people or the AI.', table: 'captions', timeColumn: 'created_datetime_utc', href: '/captions' },
  { id: 'caption_votes', label: 'Caption votes', unit: 'votes', description: 'Votes on captions in the app.', table: 'caption_votes', timeColumn: 'created_datetime_utc', href: '/insights' },
  { id: 'study_ratings', label: 'Study ratings', unit: 'ratings', description: 'Ratings participants gave in studies.', table: 'study_caption_vote_events', timeColumn: 'created_datetime_utc', href: '/studies' },
  { id: 'images', label: 'Images', unit: 'images', description: 'Images added, common-use or uploaded.', table: 'images', timeColumn: 'created_datetime_utc', href: '/images' },
  { id: 'caption_requests', label: 'Caption requests', unit: 'requests', description: 'Requests users made for captions.', table: 'caption_requests', timeColumn: 'created_datetime_utc', href: '/caption-requests' },
  { id: 'caption_jobs', label: 'Caption jobs', unit: 'jobs', description: 'Caption generation jobs started.', table: 'caption_generation_jobs', timeColumn: 'created_at', href: '/caption-jobs' },
  { id: 'model_responses', label: 'Model responses', unit: 'responses', description: 'Answers returned by the AI models.', table: 'llm_model_responses', timeColumn: 'created_datetime_utc', href: '/llm-responses' },
  { id: 'shares', label: 'Shares', unit: 'shares', description: 'Captions shared out of the app.', table: 'shares', timeColumn: 'created_datetime_utc', href: '/insights/sharing' },
  { id: 'screenshots', label: 'Screenshots', unit: 'screenshots', description: 'Screenshots users took.', table: 'screenshots', timeColumn: 'created_datetime_utc', href: '/insights/sharing' },
  { id: 'studies', label: 'Studies', unit: 'studies', description: 'Studies created.', table: 'studies', timeColumn: 'created_datetime_utc', href: '/studies' },
  { id: 'participant_responses', label: 'Participant answers', unit: 'answers', description: 'Answers to participant questions.', table: 'demographic_user_responses', timeColumn: 'created_datetime_utc', href: '/demographics/responses' },
  { id: 'reported_captions', label: 'Reported captions', unit: 'reports', description: 'Captions users flagged.', table: 'reported_captions', timeColumn: 'created_datetime_utc', href: '/reported-captions' },
  { id: 'reported_images', label: 'Reported images', unit: 'reports', description: 'Images users flagged.', table: 'reported_images', timeColumn: 'created_datetime_utc', href: '/reported-images' },
  { id: 'bug_reports', label: 'Bug reports', unit: 'reports', description: 'Problems users reported.', table: 'bug_reports', timeColumn: 'created_datetime_utc', href: '/bug-reports' },
]

export function metricById(id: string): MetricDef | undefined {
  return METRICS.find((m) => m.id === id)
}

export const RANGES = [7, 30, 90] as const
export type RangeDays = (typeof RANGES)[number]

export type AnalyticsSettings = {
  // Metric ids to show as cards, in order.
  metrics: string[]
  range: RangeDays
  // Metric drawn in the trend chart.
  chartMetric: string
  // Whether to also show the "Shares by day of the week" chart.
  showWeekdayChart: boolean
}

export const DEFAULT_SETTINGS: AnalyticsSettings = {
  // The four cards the Overview has always shown.
  metrics: ['users', 'captions', 'shares', 'screenshots'],
  range: 30,
  chartMetric: 'captions',
  showWeekdayChart: true,
}

export const MAX_CARDS = 8

/** Accepts anything (such as stored JSON) and returns valid settings, falling back per field. */
export function sanitizeSettings(raw: unknown): AnalyticsSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof AnalyticsSettings, unknown>>
  const metrics = Array.isArray(r.metrics)
    ? [...new Set(r.metrics.filter((id): id is string => typeof id === 'string' && !!metricById(id)))].slice(0, MAX_CARDS)
    : DEFAULT_SETTINGS.metrics
  const range = RANGES.includes(r.range as RangeDays) ? (r.range as RangeDays) : DEFAULT_SETTINGS.range
  const chartMetric =
    typeof r.chartMetric === 'string' && metricById(r.chartMetric) ? r.chartMetric : DEFAULT_SETTINGS.chartMetric
  const showWeekdayChart =
    typeof r.showWeekdayChart === 'boolean' ? r.showWeekdayChart : DEFAULT_SETTINGS.showWeekdayChart
  return { metrics, range, chartMetric, showWeekdayChart }
}

/** Moves one id up (-1) or down (+1) in a list, leaving the list unchanged at the ends. */
export function moveItem(list: string[], id: string, direction: -1 | 1): string[] {
  const i = list.indexOf(id)
  const j = i + direction
  if (i === -1 || j < 0 || j >= list.length) return list
  const next = [...list]
  ;[next[i], next[j]] = [next[j], next[i]]
  return next
}

const DAY_MS = 24 * 60 * 60 * 1000

/** The current period and the one before it, as [from, to) ISO strings. */
export function periods(range: RangeDays, now: Date) {
  const end = now.getTime()
  const start = end - range * DAY_MS
  return {
    current: { from: new Date(start).toISOString(), to: new Date(end).toISOString() },
    previous: { from: new Date(start - range * DAY_MS).toISOString(), to: new Date(start).toISOString() },
  }
}

export type Bucket = { from: string; to: string; label: string }

/** Chart buckets ending now: daily for 7 and 30 days, weekly for 90 days. */
export function buckets(range: RangeDays, now: Date, timeZone: string): Bucket[] {
  const size = range === 90 ? 7 : 1
  const count = Math.ceil(range / size)
  const end = now.getTime()
  const out: Bucket[] = []
  for (let i = count - 1; i >= 0; i--) {
    const to = end - i * size * DAY_MS
    const from = to - size * DAY_MS
    // Label a bucket by its last day, so the final bar reads as today.
    const label = new Date(to - 1).toLocaleDateString('en-US', { timeZone, month: 'short', day: 'numeric' })
    out.push({ from: new Date(from).toISOString(), to: new Date(to).toISOString(), label })
  }
  return out
}

/** "+12%", "−5%", "No change", or "New" when there was nothing in the previous period. */
export function changeText(current: number, previous: number): { text: string; direction: 'up' | 'down' | 'flat' } {
  if (current === previous) return { text: 'No change', direction: 'flat' }
  if (previous === 0) return { text: 'New', direction: 'up' }
  const pct = Math.round(((current - previous) / previous) * 100)
  if (pct === 0) return { text: current > previous ? '+<1%' : '−<1%', direction: current > previous ? 'up' : 'down' }
  return pct > 0 ? { text: `+${pct}%`, direction: 'up' } : { text: `−${Math.abs(pct)}%`, direction: 'down' }
}
