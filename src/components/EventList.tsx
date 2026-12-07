import { useEffect, useMemo, useRef, useState } from 'react'
import { formatDateLong } from '../lib/calendar'
import { groupByDate, searchEvents } from '../lib/timeline'
import type { CalendarConfig, HistoricalEvent } from '../lib/types'
import { IconClose, IconSearch } from './icons'
import './EventList.css'

interface EventListProps {
  calendar: CalendarConfig
  sorted: HistoricalEvent[]
  selectedId: string
  onSelect: (id: string) => void
  onClose: () => void
}

/** Browsable, searchable list of every recorded event, grouped by date. */
export function EventList({ calendar, sorted, selectedId, onSelect, onClose }: EventListProps) {
  const [query, setQuery] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const results = useMemo(() => groupByDate(searchEvents(sorted, query)), [sorted, query])
  const count = results.reduce((n, g) => n + g.events.length, 0)

  useEffect(() => {
    input.current?.focus()
  }, [])

  useEffect(() => {
    document.getElementById(`evt-row-${selectedId}`)?.scrollIntoView({ block: 'nearest' })
  }, [selectedId])

  return (
    <aside id="event-list" className="evlist" aria-label="Event list">
      <header className="evlist__head">
        <h2>Recorded events</h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close event list">
          <IconClose />
        </button>
      </header>
      <label className="evlist__search">
        <IconSearch />
        <span className="sr-only">Search events</span>
        <input
          ref={input}
          type="search"
          placeholder="Search events by title or date…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && (query ? setQuery('') : onClose())}
        />
      </label>
      <div className="evlist__count mono" aria-live="polite">
        {count} of {sorted.length} events
      </div>
      <ol className="evlist__groups">
        {results.map((g) => (
          <li key={g.key}>
            <div className="evlist__date mono">{formatDateLong(g.date, calendar)}</div>
            <ul>
              {g.events.map((e) => (
                <li key={e.id}>
                  <button
                    id={`evt-row-${e.id}`}
                    type="button"
                    className={`evlist__item${e.id === selectedId ? ' is-selected' : ''}`}
                    aria-current={e.id === selectedId ? 'true' : undefined}
                    onClick={() => onSelect(e.id)}
                  >
                    <span className="evlist__title">{e.title}</span>
                    {e.summary && <span className="evlist__summary">{e.summary}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      {count === 0 && <p className="evlist__empty">No events match “{query}”.</p>}
    </aside>
  )
}
