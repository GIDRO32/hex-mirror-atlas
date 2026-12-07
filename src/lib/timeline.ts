import { compareDates, dateKey, formatDateShort, sameDate } from './calendar'
import type { FictionalDate, HistoricalEvent } from './types'

/**
 * Sorts events chronologically. Events on the same date keep the order
 * they have in events.json (the sort is stable).
 */
export function sortEvents(events: readonly HistoricalEvent[]): HistoricalEvent[] {
  return [...events].sort((a, b) => compareDates(a.date, b.date))
}

export interface DateGroup {
  key: string
  date: FictionalDate
  events: HistoricalEvent[]
}

/** Groups already-sorted events by date. */
export function groupByDate(sorted: readonly HistoricalEvent[]): DateGroup[] {
  const groups: DateGroup[] = []
  for (const event of sorted) {
    const last = groups[groups.length - 1]
    if (last && sameDate(last.date, event.date)) {
      last.events.push(event)
    } else {
      groups.push({ key: dateKey(event.date), date: event.date, events: [event] })
    }
  }
  return groups
}

export function indexOfEvent(sorted: readonly HistoricalEvent[], id: string | undefined): number {
  return id === undefined ? -1 : sorted.findIndex((e) => e.id === id)
}

/** The previous recorded event, or undefined at the start of history. */
export function previousEvent(
  sorted: readonly HistoricalEvent[],
  id: string,
): HistoricalEvent | undefined {
  const i = indexOfEvent(sorted, id)
  return i > 0 ? sorted[i - 1] : undefined
}

/** The next recorded event, or undefined at the end of history. */
export function nextEvent(
  sorted: readonly HistoricalEvent[],
  id: string,
): HistoricalEvent | undefined {
  const i = indexOfEvent(sorted, id)
  return i >= 0 && i < sorted.length - 1 ? sorted[i + 1] : undefined
}

export function eventsOnDate(
  sorted: readonly HistoricalEvent[],
  date: FictionalDate,
): HistoricalEvent[] {
  return sorted.filter((e) => sameDate(e.date, date))
}

/** Case-insensitive search over title, summary, ID and the short date. */
export function searchEvents(
  sorted: readonly HistoricalEvent[],
  query: string,
): HistoricalEvent[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (terms.length === 0) return [...sorted]
  return sorted.filter((e) => {
    const haystack = [e.title, e.summary ?? '', e.id, formatDateShort(e.date)]
      .join(' ')
      .toLowerCase()
    return terms.every((t) => haystack.includes(t))
  })
}
