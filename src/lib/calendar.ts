import type { CalendarConfig, FictionalDate } from './types'

/** Negative when `a` is earlier than `b`, positive when later, 0 when equal. */
export function compareDates(a: FictionalDate, b: FictionalDate): number {
  return a.year - b.year || a.month - b.month || a.day - b.day
}

export function sameDate(a: FictionalDate, b: FictionalDate): boolean {
  return compareDates(a, b) === 0
}

/** Stable string key for a date, e.g. "1-4-12". Useful for grouping. */
export function dateKey(d: FictionalDate): string {
  return `${d.year}-${d.month}-${d.day}`
}

export function monthName(cal: CalendarConfig, month: number): string | undefined {
  return cal.months[month - 1]?.name
}

function signed(n: number): string {
  return n < 0 ? `−${Math.abs(n)}` : String(n)
}

/** "Year 1 / Month 4 / Day 12" (uses month names when the calendar defines them). */
export function formatDateLong(d: FictionalDate, cal: CalendarConfig): string {
  const name = monthName(cal, d.month)
  const month = name ? name : `${cal.labels.month} ${d.month}`
  return `${cal.labels.year} ${signed(d.year)} / ${month} / ${cal.labels.day} ${d.day}`
}

/** "1 / 4 / 12" — compact form for the timeline and lists. */
export function formatDateShort(d: FictionalDate): string {
  return `${signed(d.year)} / ${d.month} / ${d.day}`
}

/** Returns a problem description, or null when the date fits the calendar rules. */
export function validateDate(d: FictionalDate, cal: CalendarConfig): string | null {
  if (![d.year, d.month, d.day].every(Number.isInteger)) {
    return 'year, month and day must be whole numbers'
  }
  if (d.month < 1 || d.month > cal.months.length) {
    return `month ${d.month} is outside 1–${cal.months.length}`
  }
  const days = cal.months[d.month - 1].days
  if (d.day < 1 || d.day > days) {
    return `day ${d.day} is outside 1–${days} for month ${d.month}`
  }
  return null
}
