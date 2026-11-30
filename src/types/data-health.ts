export type DataHealthFinding = {
  check_key: string
  // A sentence for the current state: the problem when affected_count > 0, otherwise the pass.
  title: string
  // How the check counts, including its thresholds.
  detail: string
  severity: 'warning' | 'critical'
  affected_count: number
  sample_ids: string[]
  fix_path: string
  checked_at: string
  // Added by 20261129000000_data_health_checklist.sql; missing on older installs.
  why_it_matters?: string
  fix_label?: string
  // Link for one example record, with {id} replaced, and its label ("Study").
  sample_path?: string | null
  sample_label?: string | null
  // When the current problem was first found; null while the check passes.
  first_seen_at?: string | null
  run_source?: 'nightly' | 'manual'
}
