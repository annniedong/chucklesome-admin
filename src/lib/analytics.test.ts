import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SETTINGS,
  MAX_CARDS,
  METRICS,
  buckets,
  changeText,
  moveItem,
  periods,
  sanitizeSettings,
} from './analytics'

describe('metric catalog', () => {
  it('has unique ids and every default is in the catalog', () => {
    const ids = METRICS.map((m) => m.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of [...DEFAULT_SETTINGS.metrics, DEFAULT_SETTINGS.chartMetric]) expect(ids).toContain(id)
  })
})

describe('sanitizeSettings', () => {
  it('falls back to defaults for missing or broken input', () => {
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS)
    expect(sanitizeSettings('nope')).toEqual(DEFAULT_SETTINGS)
  })
  it('keeps valid choices, drops unknown and repeated metrics, and caps the number of cards', () => {
    const s = sanitizeSettings({ metrics: ['shares', 'bogus', 'shares', 'users'], range: 7, chartMetric: 'shares', showWeekdayChart: false })
    expect(s).toEqual({ metrics: ['shares', 'users'], range: 7, chartMetric: 'shares', showWeekdayChart: false })
    expect(sanitizeSettings({ metrics: METRICS.map((m) => m.id) }).metrics).toHaveLength(MAX_CARDS)
  })
  it('rejects ranges and chart metrics it does not offer', () => {
    const s = sanitizeSettings({ range: 365, chartMetric: 'bogus' })
    expect(s.range).toBe(DEFAULT_SETTINGS.range)
    expect(s.chartMetric).toBe(DEFAULT_SETTINGS.chartMetric)
  })
  it('allows hiding every card', () => {
    expect(sanitizeSettings({ metrics: [] }).metrics).toEqual([])
  })
})

describe('moveItem', () => {
  it('moves up and down and stops at the ends', () => {
    expect(moveItem(['a', 'b', 'c'], 'b', -1)).toEqual(['b', 'a', 'c'])
    expect(moveItem(['a', 'b', 'c'], 'b', 1)).toEqual(['a', 'c', 'b'])
    expect(moveItem(['a', 'b'], 'a', -1)).toEqual(['a', 'b'])
    expect(moveItem(['a', 'b'], 'x', 1)).toEqual(['a', 'b'])
  })
})

describe('periods and buckets', () => {
  const now = new Date('2026-11-29T12:00:00Z')
  it('compares the last N days with the N days before', () => {
    expect(periods(7, now)).toEqual({
      current: { from: '2026-11-22T12:00:00.000Z', to: '2026-11-29T12:00:00.000Z' },
      previous: { from: '2026-11-15T12:00:00.000Z', to: '2026-11-22T12:00:00.000Z' },
    })
  })
  it('uses daily buckets for 7 and 30 days and weekly ones for 90', () => {
    const week = buckets(7, now, 'UTC')
    expect(week).toHaveLength(7)
    expect(week[6]).toEqual({ from: '2026-11-28T12:00:00.000Z', to: '2026-11-29T12:00:00.000Z', label: 'Nov 29' })
    expect(week[0].from).toBe('2026-11-22T12:00:00.000Z')
    expect(buckets(30, now, 'UTC')).toHaveLength(30)
    const quarter = buckets(90, now, 'UTC')
    expect(quarter).toHaveLength(13)
    expect(quarter[12].to).toBe('2026-11-29T12:00:00.000Z')
  })
})

describe('changeText', () => {
  it('describes the change from the previous period', () => {
    expect(changeText(120, 100)).toEqual({ text: '+20%', direction: 'up' })
    expect(changeText(80, 100)).toEqual({ text: '−20%', direction: 'down' })
    expect(changeText(5, 5)).toEqual({ text: 'No change', direction: 'flat' })
    expect(changeText(3, 0)).toEqual({ text: 'New', direction: 'up' })
    expect(changeText(1001, 1000)).toEqual({ text: '+<1%', direction: 'up' })
  })
})
