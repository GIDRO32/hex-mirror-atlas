import { describe, expect, it } from 'vitest'
import { compareDates, formatDateLong, formatDateShort, validateDate } from '../lib/calendar'
import {
  eventsOnDate,
  groupByDate,
  nextEvent,
  previousEvent,
  searchEvents,
  sortEvents,
} from '../lib/timeline'
import type { CalendarConfig, HistoricalEvent } from '../lib/types'

const cal: CalendarConfig = {
  labels: { year: 'Year', month: 'Month', day: 'Day' },
  months: [{ days: 30 }, { name: 'Second', days: 10 }],
}

const ev = (id: string, year: number, month: number, day: number, title = id): HistoricalEvent => ({
  id,
  title,
  date: { year, month, day },
})

describe('calendar', () => {
  it('compares dates chronologically', () => {
    expect(compareDates({ year: 1, month: 2, day: 3 }, { year: 1, month: 2, day: 4 })).toBeLessThan(0)
    expect(compareDates({ year: -1, month: 2, day: 3 }, { year: 0, month: 1, day: 1 })).toBeLessThan(0)
    expect(compareDates({ year: 2, month: 1, day: 1 }, { year: 1, month: 2, day: 9 })).toBeGreaterThan(0)
  })

  it('formats dates as Year / Month / Day', () => {
    expect(formatDateLong({ year: 1, month: 1, day: 5 }, cal)).toBe('Year 1 / Month 1 / Day 5')
    expect(formatDateLong({ year: 1, month: 2, day: 5 }, cal)).toBe('Year 1 / Second / Day 5')
    expect(formatDateShort({ year: -3, month: 2, day: 5 })).toBe('−3 / 2 / 5')
  })

  it('validates dates against the calendar rules', () => {
    expect(validateDate({ year: 1, month: 2, day: 10 }, cal)).toBeNull()
    expect(validateDate({ year: 1, month: 2, day: 11 }, cal)).toMatch(/day 11/)
    expect(validateDate({ year: 1, month: 3, day: 1 }, cal)).toMatch(/month 3/)
    expect(validateDate({ year: 1.5, month: 1, day: 1 }, cal)).toMatch(/whole/)
  })
})

describe('timeline navigation', () => {
  const sorted = sortEvents([ev('c', 2, 1, 1), ev('a', 1, 1, 1), ev('b1', 1, 5, 2), ev('b2', 1, 5, 2)])

  it('sorts chronologically and keeps file order on the same date', () => {
    expect(sorted.map((e) => e.id)).toEqual(['a', 'b1', 'b2', 'c'])
  })

  it('moves between recorded events, including events on the same date', () => {
    expect(nextEvent(sorted, 'a')?.id).toBe('b1')
    expect(nextEvent(sorted, 'b1')?.id).toBe('b2')
    expect(nextEvent(sorted, 'c')).toBeUndefined()
    expect(previousEvent(sorted, 'b2')?.id).toBe('b1')
    expect(previousEvent(sorted, 'a')).toBeUndefined()
    expect(nextEvent(sorted, 'unknown')).toBeUndefined()
  })

  it('groups events by date', () => {
    const groups = groupByDate(sorted)
    expect(groups.map((g) => g.events.map((e) => e.id))).toEqual([['a'], ['b1', 'b2'], ['c']])
    expect(eventsOnDate(sorted, { year: 1, month: 5, day: 2 }).map((e) => e.id)).toEqual(['b1', 'b2'])
  })

  it('searches titles and dates', () => {
    const list = sortEvents([ev('x', 1, 1, 1, 'Planet forms'), ev('y', 4, 2, 9, 'Recovery')])
    expect(searchEvents(list, 'planet').map((e) => e.id)).toEqual(['x'])
    expect(searchEvents(list, '4 / 2').map((e) => e.id)).toEqual(['y'])
    expect(searchEvents(list, '  ')).toHaveLength(2)
  })
})
