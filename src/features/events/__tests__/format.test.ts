import { describe, expect, it } from 'vitest'
import {
  describeEventCounts,
  formatEventDates,
  formatEventTime,
  fromDateTimeLocalValue,
  toDateTimeLocalValue,
} from '../format'

describe('event formatting', () => {
  it('formats date ranges in UTC', () => {
    expect(
      formatEventDates(Date.UTC(2026, 8, 26, 10), Date.UTC(2026, 8, 28, 18)),
    ).toBe('Sep 26 – Sep 28, 2026')
    expect(
      formatEventDates(Date.UTC(2026, 8, 26, 10), Date.UTC(2026, 8, 26, 18)),
    ).toBe('Sep 26, 2026')
    expect(
      formatEventDates(Date.UTC(2026, 11, 30, 10), Date.UTC(2027, 0, 2, 18)),
    ).toBe('Dec 30, 2026 – Jan 2, 2027')
    expect(formatEventTime(Date.UTC(2026, 8, 26, 14, 30))).toBe(
      'Sep 26, 2026, 14:30 UTC',
    )
  })

  it('round-trips datetime-local values', () => {
    const at = new Date(2026, 8, 26, 14, 30).getTime()
    expect(fromDateTimeLocalValue(toDateTimeLocalValue(at))).toBe(at)
    expect(fromDateTimeLocalValue('')).toBeNaN()
  })

  it('counts projects and builders', () => {
    expect(
      describeEventCounts({ submissionCount: 1, participantCount: 4 }),
    ).toBe('1 project · 4 builders')
  })
})
