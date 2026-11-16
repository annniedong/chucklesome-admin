import { supabase } from '@/utils/supabase/client'
import type { DataHealthFinding } from '@/types/data-health'

function client() {
  if (!supabase) throw new Error('Supabase is not configured.')
  return supabase
}

function requestError(error: { code?: string; message: string }) {
  if (error.code === '42501') return new Error('Superadmin access is required to view data health.')
  // 42P01 / PGRST205: the table is missing. PGRST202 / 42883: the function is missing.
  if (['42P01', 'PGRST205', 'PGRST202', '42883'].includes(error.code ?? '')) {
    return new Error('Data-health checks are not installed in this environment. Apply the data_health_checks migration.')
  }
  return new Error(`Unable to load data health: ${error.message}`)
}

export const DataHealthService = {
  async list(): Promise<DataHealthFinding[]> {
    // The generated Supabase types predate this table, so the rows are typed here.
    const { data, error } = await client()
      .from('data_health_findings' as never)
      .select('*')
      .order('check_key')
    if (error) throw requestError(error)
    return (data ?? []) as unknown as DataHealthFinding[]
  },
  async runNow(): Promise<void> {
    const { error } = await client().rpc('run_data_health_checks' as never)
    if (error) throw requestError(error)
  },
}
