import { describe, expect, it } from 'vitest'
import { isFillPage, sanitizePicks } from './picks'

describe('sanitizePicks', () => {
  it('keeps well-formed picks and drops the rest', () => {
    expect(
      sanitizePicks({
        study: { id: 4, label: '  intern-energy ', extra: true },
        imageSet: { id: '4', label: 'x' },
        flavor: { id: 2, label: '' },
        user: { id: 1, label: 'nope' },
      }),
    ).toEqual({ study: { id: 4, label: 'intern-energy' } })
    expect(sanitizePicks(null)).toEqual({})
  })
})

describe('isFillPage', () => {
  it('accepts only known pages', () => {
    expect(isFillPage('study_wizard')).toBe(true)
    expect(isFillPage('constructor')).toBe(false)
  })
})
