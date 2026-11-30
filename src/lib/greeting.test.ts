import { describe, expect, it } from 'vitest'
import { greetingName, welcomeLine } from './greeting'

describe('greetingName', () => {
  it('prefers the profile first name', () => {
    expect(greetingName(' Annie ', { full_name: 'Someone Else' })).toBe('Annie')
  })
  it('falls back to the Google account name, first word only', () => {
    expect(greetingName(null, { given_name: 'Sam' })).toBe('Sam')
    expect(greetingName('', { full_name: 'Jordan Lee' })).toBe('Jordan')
    expect(greetingName(undefined, { name: 'Pat  Q' })).toBe('Pat')
  })
  it('returns null rather than guessing from an email', () => {
    expect(greetingName(null, { email: 'x@y.com' })).toBeNull()
    expect(greetingName(null, null)).toBeNull()
  })
})

describe('welcomeLine', () => {
  it('includes the name only when there is one', () => {
    expect(welcomeLine('Annie')).toBe('Welcome back, Annie')
    expect(welcomeLine(null)).toBe('Welcome back')
  })
})
