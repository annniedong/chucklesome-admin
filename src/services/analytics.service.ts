import { supabase } from '@/utils/supabase/client'
import type { MetricDef } from '@/lib/analytics'

// Counts rows for the Overview analytics with the signed-in admin's own session.
export const AnalyticsService = {
  /** Rows in the metric's table, optionally created in [from, to). */
  async count(metric: MetricDef, range?: { from: string; to: string }): Promise<number> {
    if (!supabase) throw new Error('Supabase is not configured.')
    // The table name comes from the fixed METRICS catalog, so it is typed loosely here.
    let query = supabase.from(metric.table as never).select('*', { count: 'exact', head: true })
    if (range) query = query.gte(metric.timeColumn as never, range.from as never).lt(metric.timeColumn as never, range.to as never)
    const { count, error } = await query
    if (error) throw new Error(`Unable to count ${metric.label.toLowerCase()}: ${error.message}`)
    return count ?? 0
  },
}
