export type DataHealthFinding = {
  check_key: string
  title: string
  detail: string
  severity: 'warning' | 'critical'
  affected_count: number
  sample_ids: string[]
  fix_path: string
  checked_at: string
}
