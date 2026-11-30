import { describe, expect, it } from 'vitest'
import {
  findingTitle,
  formatWhen,
  lastCheckedAt,
  nextNightlyRun,
  problemAge,
  problemsForNav,
  sampleHref,
  sampleText,
  splitFindings,
} from './data-health'
import type { DataHealthFinding } from '@/types/data-health'

const base: DataHealthFinding = {
  check_key: 'k',
  title: '3 studies have no captions',
  detail: 'how',
  severity: 'critical',
  affected_count: 3,
  sample_ids: ['41'],
  fix_path: '/study-caption-mappings',
  checked_at: '2026-11-29T07:00:00Z',
  why_it_matters: 'why',
  fix_label: 'Map captions',
  sample_path: '/study/{id}',
  sample_label: 'Study',
  first_seen_at: '2026-11-29T07:00:00Z',
  run_source: 'nightly',
}
const f = (over: Partial<DataHealthFinding>): DataHealthFinding => ({ ...base, ...over })

describe('splitFindings', () => {
  it('lists critical problems first, then by count, and keeps passing checks', () => {
    const { problems, passing } = splitFindings([
      f({ check_key: 'warn', severity: 'warning', affected_count: 50 }),
      f({ check_key: 'small', affected_count: 1 }),
      f({ check_key: 'ok', affected_count: 0 }),
      f({ check_key: 'big', affected_count: 9 }),
    ])
    expect(problems.map((p) => p.check_key)).toEqual(['big', 'small', 'warn'])
    expect(passing.map((p) => p.check_key)).toEqual(['ok'])
  })
  it('handles findings that have not loaded', () => {
    expect(splitFindings(null)).toEqual({ problems: [], passing: [] })
  })
})

describe('schedule', () => {
  it('next nightly run is 07:00 UTC today if still ahead, otherwise tomorrow', () => {
    expect(nextNightlyRun(new Date('2026-11-29T06:59:00Z')).toISOString()).toBe('2026-11-29T07:00:00.000Z')
    expect(nextNightlyRun(new Date('2026-11-29T07:00:00Z')).toISOString()).toBe('2026-11-30T07:00:00.000Z')
  })
  it('names the day in the admin time zone', () => {
    const now = new Date('2026-11-29T20:00:00Z') // 12:00 PM in Los Angeles
    expect(formatWhen(new Date('2026-11-29T15:00:00Z'), now, 'America/Los_Angeles')).toBe('today at 7:00 AM')
    expect(formatWhen(new Date('2026-11-30T07:00:00Z'), now, 'America/Los_Angeles')).toBe('today at 11:00 PM')
    expect(formatWhen(new Date('2026-11-30T07:00:00Z'), now, 'UTC')).toBe('tomorrow at 7:00 AM')
    expect(formatWhen(new Date('2026-11-20T07:00:00Z'), now, 'UTC')).toBe('Nov 20 at 7:00 AM')
  })
  it('finds the most recent run', () => {
    const last = lastCheckedAt([f({ checked_at: '2026-11-28T07:00:00Z' }), f({ check_key: 'b', checked_at: '2026-11-29T07:00:00Z' })])
    expect(last?.check_key).toBe('b')
  })
})

describe('problemAge', () => {
  const now = new Date('2026-11-29T12:00:00Z')
  it('marks problems found in the last day as new', () => {
    expect(problemAge(f({ first_seen_at: '2026-11-29T07:00:00Z' }), now)).toBe('New')
  })
  it('counts days for older problems', () => {
    expect(problemAge(f({ first_seen_at: '2026-11-28T07:00:00Z' }), now)).toBe('Open for 1 day')
    expect(problemAge(f({ first_seen_at: '2026-11-25T07:00:00Z' }), now)).toBe('Open for 4 days')
  })
  it('says nothing for passing checks or older installs', () => {
    expect(problemAge(f({ affected_count: 0, first_seen_at: null }), now)).toBeNull()
    expect(problemAge(f({ first_seen_at: undefined }), now)).toBeNull()
  })
})

describe('problemsForNav', () => {
  it('puts each problem on the sidebar entry and section that fixes it', () => {
    const { byHref, bySection } = problemsForNav([
      f({ check_key: 'a', fix_path: '/study-caption-mappings' }),
      f({ check_key: 'b', fix_path: '/study/41' }),
      f({ check_key: 'c', fix_path: '/caption-jobs' }),
      f({ check_key: 'd', fix_path: '/caption-jobs' }),
      f({ check_key: 'e', fix_path: '/humor-flavor/2' }),
      f({ check_key: 'x', fix_path: '/nowhere' }),
    ])
    expect(Object.fromEntries(Object.entries(byHref).map(([k, v]) => [k, v.map((p) => p.check_key)]))).toEqual({
      '/study-caption-mappings': ['a'],
      '/studies': ['b'],
      '/caption-jobs': ['c', 'd'],
      '/humor-flavors': ['e'],
    })
    expect(Object.fromEntries(Object.entries(bySection).map(([k, v]) => [k, v.length]))).toEqual({
      studies: 2,
      monitoring: 2,
      'ai-humor': 1,
    })
  })
})

describe('samples and titles', () => {
  it('links and labels example records', () => {
    expect(sampleHref(f({}), '41')).toBe('/study/41')
    expect(sampleText(f({}), '41')).toBe('Study 41')
    expect(sampleText(f({ sample_label: 'Job' }), '3f2a9c1e-0000-4000-8000-000000000000')).toBe('Job 3f2a9c1e…')
    expect(sampleHref(f({ sample_path: null }), '41')).toBeNull()
  })
  it('adds the count to titles from before the checklist migration', () => {
    expect(findingTitle(f({}))).toBe('3 studies have no captions')
    expect(findingTitle(f({ title: 'Stuck caption jobs', why_it_matters: undefined, affected_count: 2 }))).toBe('Stuck caption jobs (2)')
    expect(findingTitle(f({ title: 'Stuck caption jobs', why_it_matters: undefined, affected_count: 0 }))).toBe('No stuck caption jobs')
    expect(findingTitle(f({ title: 'Every visible study has captions', affected_count: 0 }))).toBe('Every visible study has captions')
  })
})
