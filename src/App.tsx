import { useCallback, useEffect, useMemo, useState } from 'react'
import { EventList } from './components/EventList'
import { GalaxyMap } from './components/GalaxyMap'
import { Header } from './components/Header'
import { ImagePreviewProvider } from './components/ImagePreviewProvider'
import { InfoPanel } from './components/InfoPanel'
import { PlaceholderPage } from './components/PlaceholderPage'
import { TimelineBar } from './components/TimelineBar'
import { atlasData } from './data'
import { formatDateLong, formatDateShort } from './lib/calendar'
import { buildRegistry, validateAtlas } from './lib/entries'
import { changesOnDate, reconstructState } from './lib/history'
import { buildMapModel } from './lib/mapModel'
import { useRoute, type Route } from './lib/route'
import { groupByDate, indexOfEvent, sortEvents } from './lib/timeline'
import './App.css'

const data = atlasData
const registry = buildRegistry(data)
const sorted = sortEvents(data.events)
const groups = groupByDate(sorted)
const report = validateAtlas(data)

if (report.errors.length || report.warnings.length) {
  console.group('Hex Mirror Atlas: data check')
  report.errors.forEach((e) => console.error(e))
  report.warnings.forEach((w) => console.warn(w))
  console.groupEnd()
}

export default function App() {
  return (
    <ImagePreviewProvider enabled={Boolean(data.site.showImagePlaceholders)}>
      <Atlas />
    </ImagePreviewProvider>
  )
}

function Atlas() {
  const [route, navigate] = useRoute()
  const [playRequested, setPlaying] = useState(false)
  const isMapView = route.view === 'map' || route.view === 'timeline'

  const selectedIndex = Math.max(0, indexOfEvent(sorted, route.params.event))
  const selected = sorted[selectedIndex]
  const groupIndex = groups.findIndex((g) => g.events.some((e) => e.id === selected.id))
  const group = groups[groupIndex]
  // Playback stops by itself at the latest event.
  const playing = playRequested && selectedIndex < sorted.length - 1

  // The map depends only on the date: every change up to and including it.
  const state = useMemo(() => reconstructState(data.initialState, sorted, selected.date), [selected.date])
  const previous = useMemo(
    () => reconstructState(data.initialState, sorted, groupIndex > 0 ? groups[groupIndex - 1].date : null),
    [groupIndex],
  )
  const dateChanges = useMemo(() => changesOnDate(sorted, selected.date), [selected.date])
  const model = useMemo(
    () =>
      buildMapModel({
        state,
        previous,
        registry,
        dateEvents: group.events,
        selectedEventId: selected.id,
        changedIds: new Set(dateChanges.map((c) => c.change.target)),
      }),
    [state, previous, group, selected.id, dateChanges],
  )

  useEffect(() => {
    const warnings = [...state.warnings, ...model.warnings]
    if (warnings.length) console.warn(`Map at ${formatDateShort(selected.date)}:`, warnings)
  }, [state, model, selected.date])

  const go = useCallback(
    (params: Route['params'], view = route.view) =>
      navigate({ view: view === 'map' || view === 'timeline' ? view : 'map', params }, { replace: true }),
    [navigate, route.view],
  )

  const selectEvent = useCallback((id: string) => go({ event: id, entry: id }), [go])

  /** Opens any entry. Opening an event also moves the map to its date. */
  const openEntry = useCallback(
    (id: string) => {
      if (registry.get(id)?.category === 'event') selectEvent(id)
      else go({ event: selected.id, entry: id })
    },
    [go, selectEvent, selected.id],
  )

  const closePanel = useCallback(() => go({ event: selected.id }), [go, selected.id])
  const toggleList = () => go(route.params, route.view === 'timeline' ? 'map' : 'timeline')

  // Playback: advance one event at a time, then stop at the latest event.
  useEffect(() => {
    if (!playing) return
    const next = sorted[selectedIndex + 1]
    const timer = window.setTimeout(() => selectEvent(next.id), data.site.playbackIntervalMs)
    return () => window.clearTimeout(timer)
  }, [playing, selectedIndex, selectEvent])

  const togglePlay = () => {
    if (playing) {
      setPlaying(false)
      return
    }
    if (selectedIndex === sorted.length - 1) selectEvent(sorted[0].id)
    setPlaying(true)
  }

  // Keyboard: ← → previous/next, Home/End first/latest, Esc closes.
  useEffect(() => {
    if (!isMapView) return
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (target.closest('input, textarea, select, [contenteditable]')) return
      if (e.altKey || e.ctrlKey || e.metaKey) return
      const move = (i: number) => {
        const evt = sorted[i]
        if (evt) {
          e.preventDefault()
          setPlaying(false)
          selectEvent(evt.id)
        }
      }
      if (e.key === 'ArrowRight') move(selectedIndex + 1)
      else if (e.key === 'ArrowLeft') move(selectedIndex - 1)
      else if (e.key === 'Home') move(0)
      else if (e.key === 'End') move(sorted.length - 1)
      else if (e.key === 'Escape') {
        if (route.view === 'timeline') go(route.params, 'map')
        else if (route.params.entry) closePanel()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isMapView, selectedIndex, selectEvent, closePanel, go, route])

  const openRecord = route.params.entry ? registry.get(route.params.entry) : undefined
  const dateLabel = formatDateLong(selected.date, data.calendar)

  return (
    <div className="app">
      <Header site={data.site} calendar={data.calendar} date={selected.date} route={route} />

      {import.meta.env.DEV && report.errors.length > 0 && (
        <div className="data-errors" role="alert">
          <strong>Data check found {report.errors.length} problem(s) in the JSON files:</strong>
          <ul>
            {report.errors.slice(0, 6).map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      {isMapView ? (
        <>
          <main className="app__stage">
            <GalaxyMap
              model={model}
              site={data.site}
              dateLabel={dateLabel}
              changeCount={dateChanges.length}
              activeEntryId={openRecord?.entry.id}
              panelOpen={Boolean(openRecord)}
              onSelect={openEntry}
            />
            {route.view === 'timeline' && (
              <EventList
                calendar={data.calendar}
                sorted={sorted}
                selectedId={selected.id}
                onSelect={(id) => {
                  setPlaying(false)
                  selectEvent(id)
                }}
                onClose={() => go(route.params, 'map')}
              />
            )}
            {openRecord && (
              <InfoPanel
                record={openRecord}
                data={data}
                registry={registry}
                sorted={sorted}
                state={state}
                dateEvents={group.events}
                selectedEventId={selected.id}
                onOpen={openEntry}
                onClose={closePanel}
              />
            )}
          </main>
          <TimelineBar
            calendar={data.calendar}
            sorted={sorted}
            groups={groups}
            selected={selected}
            selectedIndex={selectedIndex}
            groupIndex={groupIndex}
            playing={playing}
            listOpen={route.view === 'timeline'}
            onSelect={(id) => {
              setPlaying(false)
              selectEvent(id)
            }}
            onTogglePlay={togglePlay}
            onToggleList={toggleList}
          />
        </>
      ) : (
        <OtherPage route={route} />
      )}
    </div>
  )
}

function OtherPage({ route }: { route: Route }) {
  if (route.view === 'database') {
    return (
      <PlaceholderPage title="Database" route={route}>
        <span className="page__phase">Planned · Phase 5–6</span>
        <p>
          A searchable index of planets, locations, characters, events, logs and projects. Until then,
          every entry can be opened from the galaxy map.
        </p>
      </PlaceholderPage>
    )
  }
  if (route.view === 'projects') {
    return (
      <PlaceholderPage title="Projects" route={route}>
        <span className="page__phase">Planned · Phase 6</span>
        <p>Links to GEEDRO's games, videos, music, artwork and other releases.</p>
      </PlaceholderPage>
    )
  }
  return (
    <PlaceholderPage title="About the Atlas" route={route}>
      <p>{data.site.tagline}.</p>
      <p>
        Choose a historical event to see how the galaxy looked at that moment, explore the markers that
        matter on that date, and follow links to related entries and projects.
      </p>
      {data.site.sampleData && (
        <p>
          <strong>Note:</strong> the atlas currently shows temporary sample data for testing. It is not
          official Hex Mirror Galaxy lore.
        </p>
      )}
    </PlaceholderPage>
  )
}
