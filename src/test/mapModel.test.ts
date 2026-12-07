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

describe('map model (lore events)', () => {
  const ids = (eventId: string) => modelAt(eventId).bodies.map((b) => b.id)

  it('shows the Hex Mirror alone at the start, then Black Eye Matter approaching', () => {
    expect(ids('evt-hex-mirror-wanders')).toEqual(['hex-mirror'])
    expect(ids('evt-bem-approaches')).toEqual(['hex-mirror', 'black-eye-matter'])
  })

  it('collision: removes the Hex Mirror, releases the substance and disfigures Black Eye Matter', () => {
    const m = modelAt('evt-collision')
    expect(m.bodies.map((b) => b.id)).not.toContain('hex-mirror')
    expect(m.ghosts.map((g) => g.id)).toEqual(['hex-mirror'])
    expect(m.bodies.find((b) => b.id === 'black-eye-matter')?.status).toBe('disfigured')
    // The substance is a background layer, drawn first.
    expect(m.bodies[0].id).toBe('hex-mirror-substance')
  })

  it('Black Eye Matter freezes and the substance spreads wide', () => {
    const before = modelAt('evt-collision').bodies.find((b) => b.id === 'hex-mirror-substance')!
    const after = modelAt('evt-bem-freezes').bodies.find((b) => b.id === 'hex-mirror-substance')!
    expect(after.size).toBeGreaterThan(before.size)
    expect(modelAt('evt-bem-freezes').bodies.find((b) => b.id === 'black-eye-matter')?.status).toBe('frozen')
  })

  it('forms seven planets: three infected, four not, each with moons', () => {
    const m = modelAt('evt-planets-form')
    const planets = m.bodies.filter((b) => b.body.kind === 'planet')
    expect(planets).toHaveLength(7)
    expect(planets.filter((p) => p.status === 'infected').map((p) => p.id).sort()).toEqual([
      'blue-planet',
      'green-planet',
      'red-planet',
    ])
    for (const p of planets) {
      expect(m.bodies.filter((b) => b.body.kind === 'moon' && b.id.startsWith(p.id)).length).toBeGreaterThan(1)
    }
    expect(m.orbits.length).toBeGreaterThanOrEqual(7)
  })

  it('replaces the remaining substance with the web, keeping the planets', () => {
    const m = modelAt('evt-web-forms')
    expect(m.bodies.map((b) => b.id)).toContain('substance-web')
    expect(m.bodies.map((b) => b.id)).not.toContain('hex-mirror-substance')
    expect(m.bodies.filter((b) => b.body.kind === 'planet')).toHaveLength(7)
    expect(m.markers.find((mk) => mk.isSelectedEvent)?.pinnedTo).toBe('blue-planet')
  })

  it('restores the earlier map when going back in time', () => {
    modelAt('evt-web-forms')
    expect(ids('evt-hex-mirror-wanders')).toEqual(['hex-mirror'])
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
