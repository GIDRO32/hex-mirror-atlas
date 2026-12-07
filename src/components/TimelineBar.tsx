import { formatDateLong, formatDateShort } from '../lib/calendar'
import type { DateGroup } from '../lib/timeline'
import type { CalendarConfig, HistoricalEvent } from '../lib/types'
import { IconFirst, IconLast, IconList, IconNext, IconPause, IconPlay, IconPrev } from './icons'
import './TimelineBar.css'

interface TimelineBarProps {
  calendar: CalendarConfig
  sorted: HistoricalEvent[]
  groups: DateGroup[]
  selected: HistoricalEvent
  selectedIndex: number
  groupIndex: number
  playing: boolean
  listOpen: boolean
  onSelect: (id: string) => void
  onTogglePlay: () => void
  onToggleList: () => void
}

export function TimelineBar({
  calendar,
  sorted,
  groups,
  selected,
  selectedIndex,
  groupIndex,
  playing,
  listOpen,
  onSelect,
  onTogglePlay,
  onToggleList,
}: TimelineBarProps) {
  const first = sorted[0]
  const last = sorted[sorted.length - 1]
  const prev = sorted[selectedIndex - 1]
  const next = sorted[selectedIndex + 1]
  const sameDate = groups[groupIndex]?.events ?? []
  const positionInDate = sameDate.findIndex((e) => e.id === selected.id)
  const span = Math.max(groups.length - 1, 1)
  const progress = groups.length > 1 ? (groupIndex / span) * 100 : 100

  return (
    <section className="tl" aria-label="Timeline">
      <div className="tl__controls" role="group" aria-label="Event navigation">
        <button type="button" className="icon-btn" onClick={() => onSelect(first.id)} disabled={selectedIndex === 0} aria-label="First event" title="First event (Home)">
          <IconFirst />
        </button>
        <button type="button" className="icon-btn tl__step" onClick={() => prev && onSelect(prev.id)} disabled={!prev} aria-label="Previous event" title="Previous event (←)">
          <IconPrev />
          <span>Previous</span>
        </button>
        <button
          type="button"
          className={`icon-btn tl__play${playing ? ' is-playing' : ''}`}
          onClick={onTogglePlay}
          aria-pressed={playing}
          aria-label={playing ? 'Pause playback' : 'Play through events'}
          title={playing ? 'Pause' : 'Play through events'}
        >
          {playing ? <IconPause /> : <IconPlay />}
        </button>
        <button type="button" className="icon-btn tl__step" onClick={() => next && onSelect(next.id)} disabled={!next} aria-label="Next event" title="Next event (→)">
          <span>Next</span>
          <IconNext />
        </button>
        <button type="button" className="icon-btn" onClick={() => onSelect(last.id)} disabled={selectedIndex === sorted.length - 1} aria-label="Latest event" title="Latest event (End)">
          <IconLast />
        </button>
      </div>

      <div className="tl__current" aria-live="polite">
        <div className="tl__date mono">{formatDateLong(selected.date, calendar)}</div>
        <div className="tl__title">{selected.title}</div>
        <div className="tl__meta mono">
          Event {selectedIndex + 1} of {sorted.length}
          {sameDate.length > 1 && (
            <span className="tl__same">
              {' '}· {positionInDate + 1} of {sameDate.length} on this date
            </span>
          )}
        </div>
      </div>

      <button
        type="button"
        className={`tl__list-btn${listOpen ? ' is-open' : ''}`}
        onClick={onToggleList}
        aria-expanded={listOpen}
        aria-controls="event-list"
      >
        <IconList />
        <span>Events</span>
        <span className="tl__count mono">{sorted.length}</span>
      </button>

      <div className="tl__track">
        <div className="tl__rail" aria-hidden="true">
          <div className="tl__fill" style={{ width: `${progress}%` }} />
        </div>
        <ol className="tl__ticks">
          {groups.map((g, i) => {
            const isCurrent = i === groupIndex
            return (
              <li
                key={g.key}
                className={`tl__tick${isCurrent ? ' is-current' : ''}${i < groupIndex ? ' is-past' : ''}`}
                style={{ left: groups.length > 1 ? `${(i / span) * 100}%` : '50%' }}
              >
                <div className="tl__dots">
                  {g.events.map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      className={`tl__dot${e.id === selected.id ? ' is-selected' : ''}`}
                      onClick={() => onSelect(e.id)}
                      aria-label={`${formatDateLong(e.date, calendar)}: ${e.title}`}
                      aria-current={e.id === selected.id ? 'true' : undefined}
                      title={e.title}
                    />
                  ))}
                </div>
                <span className="tl__tick-label mono">{formatDateShort(g.date)}</span>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
