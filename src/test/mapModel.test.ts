import { describe, expect, it } from 'vitest'
import { atlasData } from '../data'
import { buildRegistry } from '../lib/entries'
import { changesOnDate, reconstructState } from '../lib/history'
import { classifyAspect, fitInBox } from '../lib/images'
import { buildMapModel, pinnedOffset } from '../lib/mapModel'
import { eventsOnDate, groupByDate, sortEvents } from '../lib/timeline'

const registry = buildRegistry(atlasData)
const sorted = sortEvents(atlasData.events)
const groups = groupByDate(sorted)

function modelAt(eventId: string) {
  const event = sorted.find((e) => e.id === eventId)!
  const gi = groups.findIndex((g) => g.events.includes(event))
  return buildMapModel({
    state: reconstructState(atlasData.initialState, sorted, event.date),
    previous: reconstructState(atlasData.initialState, sorted, gi > 0 ? groups[gi - 1].date : null),
    registry,
    dateEvents: eventsOnDate(sorted, event.date),
    selectedEventId: event.id,
    changedIds: new Set(changesOnDate(sorted, event.date).map((c) => c.change.target)),
  })
}

describe('map model', () => {
  it('shows the pre-Shatter object first, then its remains and a ghost of the removed object', () => {
    expect(modelAt('sample-evt-001').bodies.map((b) => b.id)).toEqual(['hex-mirror'])
    const shatter = modelAt('sample-evt-003')
    expect(shatter.bodies.map((b) => b.id)).toContain('hex-mirror-remains')
    expect(shatter.bodies.map((b) => b.id)).not.toContain('hex-mirror')
    expect(shatter.ghosts.map((g) => g.id)).toEqual(['hex-mirror'])
    expect(shatter.bodies.find((b) => b.id === 'fragment-a')?.changed).toBe(true)
  })

  it('shows event markers for every event on the selected date', () => {
    const first = modelAt('sample-evt-002')
    const events = first.markers.filter((m) => m.isEvent)
    expect(events.map((m) => m.entryId)).toEqual(['sample-evt-001', 'sample-evt-002'])
    expect(events.find((m) => m.isSelectedEvent)?.entryId).toBe('sample-evt-002')
  })

  it('keeps permanent locations once they exist and gives pinned markers separate slots', () => {
    const later = modelAt('sample-evt-008')
    const settlement = later.markers.find((m) => m.entryId === 'sample-settlement')!
    expect(settlement.pinnedTo).toBe('planet-a')
    const onB = later.markers.filter((m) => m.pinnedTo === 'planet-b').map((m) => m.slot)
    expect(new Set(onB).size).toBe(onB.length)
    expect(later.bodies.find((b) => b.id === 'planet-b')?.status).toBe('recovered')
  })

  it('spaces pinned markers at least ~24px apart on screen', () => {
    const a = pinnedOffset({ pinnedTo: 'x', anchorRadius: 5, slot: 0 }, 0.5)
    const b = pinnedOffset({ pinnedTo: 'x', anchorRadius: 5, slot: 1 }, 0.5)
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(23.5)
    expect(pinnedOffset({ anchorRadius: 0, slot: 0 }, 1)).toEqual({ x: 0, y: 0 })
  })
})

describe('image adaptation helpers', () => {
  it('classifies aspect ratios', () => {
    expect(classifyAspect(undefined)).toBe('none')
    expect(classifyAspect(3)).toBe('panoramic')
    expect(classifyAspect(1.5)).toBe('landscape')
    expect(classifyAspect(1)).toBe('square')
    expect(classifyAspect(2 / 3)).toBe('portrait')
    expect(classifyAspect(0.4)).toBe('tall')
  })

  it('fits any image inside a square box without distortion', () => {
    expect(fitInBox(3, 60)).toEqual({ width: 60, height: 20 })
    expect(fitInBox(0.5, 60)).toEqual({ width: 30, height: 60 })
  })
})
