import type { DataHealthFinding } from '@/types/data-health'
import { navItemForPath } from '@/config/admin-nav'

export type NavProblems = {
  // Problems whose fix page is this sidebar entry, keyed by the entry's href.
  byHref: Record<string, DataHealthFinding[]>
  // The same problems, keyed by section id, for the section's own badge.
  bySection: Record<string, DataHealthFinding[]>
}

/** Places each problem on the sidebar entry (and section) that fixes it. */
export function problemsForNav(problems: DataHealthFinding[]): NavProblems {
  const byHref: NavProblems['byHref'] = {}
  const bySection: NavProblems['bySection'] = {}
  for (const p of problems) {
    const item = navItemForPath(p.fix_path)
    if (!item) continue
    ;(byHref[item.href] ??= []).push(p)
    ;(bySection[item.sectionId] ??= []).push(p)
  }
  return { byHref, bySection }
}

// Matches the pg_cron schedule '0 7 * * *' in 20261110000000_data_health_checks.sql.
export const NIGHTLY_UTC_HOUR = 7

const DAY_MS = 24 * 60 * 60 * 1000

/** Failing checks (critical first) and passing checks, each in a stable order. */
export function splitFindings(findings: DataHealthFinding[] | null) {
  const all = findings ?? []
  const problems = all
    .filter((f) => f.affected_count > 0)
    .sort((a, b) => Number(b.severity === 'critical') - Number(a.severity === 'critical') || b.affected_count - a.affected_count)
  const passing = all.filter((f) => f.affected_count === 0)
  return { problems, passing }
}

export function lastCheckedAt(findings: DataHealthFinding[] | null): DataHealthFinding | null {
  return (findings ?? []).reduce<DataHealthFinding | null>(
    (latest, f) => (!latest || f.checked_at > latest.checked_at ? f : latest),
    null,
  )
}

export function nextNightlyRun(now: Date): Date {
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), NIGHTLY_UTC_HOUR))
  if (next <= now) next.setUTCDate(next.getUTCDate() + 1)
  return next
}

function dayKey(date: Date, timeZone: string) {
  return date.toLocaleDateString('en-CA', { timeZone })
}

/** "today at 7:00 AM", "tomorrow at 11:00 PM", "yesterday at …", or "Nov 27 at …", in the admin's time zone. */
export function formatWhen(date: Date, now: Date, timeZone: string): string {
  const time = date.toLocaleTimeString('en-US', { timeZone, hour: 'numeric', minute: '2-digit' })
  const day = dayKey(date, timeZone)
  const names: Record<string, string> = {
    [dayKey(now, timeZone)]: 'today',
    [dayKey(new Date(now.getTime() + DAY_MS), timeZone)]: 'tomorrow',
    [dayKey(new Date(now.getTime() - DAY_MS), timeZone)]: 'yesterday',
  }
  const label = names[day] ?? date.toLocaleDateString('en-US', { timeZone, month: 'short', day: 'numeric' })
  return `${label} at ${time}`
}

/**
 * The finding's sentence. Rows from before the checklist migration have a bare title
 * ("Stuck caption jobs"), so add the count to a problem and say "No …" for a pass.
 */
export function findingTitle(f: DataHealthFinding): string {
  if (f.why_it_matters !== undefined) return f.title
  if (f.affected_count === 0) return `No ${f.title.charAt(0).toLowerCase()}${f.title.slice(1)}`
  return `${f.title} (${f.affected_count.toLocaleString()})`
}

/** "New" for a problem found in the last day, otherwise "Open for 3 days". Null if unknown. */
export function problemAge(f: DataHealthFinding, now: Date): string | null {
  if (!f.first_seen_at || f.affected_count === 0) return null
  const days = Math.floor((now.getTime() - new Date(f.first_seen_at).getTime()) / DAY_MS)
  if (days < 1) return 'New'
  return `Open for ${days} ${days === 1 ? 'day' : 'days'}`
}

/** Link for one example record, or null when the check has no detail page. */
export function sampleHref(f: DataHealthFinding, id: string): string | null {
  return f.sample_path ? f.sample_path.replace('{id}', encodeURIComponent(id)) : null
}

/** "Study 41", or "Job 3f2a9c1e…" for long ids such as UUIDs. */
export function sampleText(f: DataHealthFinding, id: string): string {
  const short = id.length > 12 ? `${id.slice(0, 8)}…` : id
  return f.sample_label ? `${f.sample_label} ${short}` : short
}
