import { describe, expect, it } from 'vitest'
import { atlasData } from '../data'
import {
  changesOnDate,
  eventsConcerning,
  firstAppearance,
  reconstructState,
  resolvePlacement,
  resolvePositions,
} from '../lib/history'
import { sortEvents } from '../lib/timeline'
import type { HistoricalEvent, InitialState } from '../lib/types'

const initial: InitialState = {
  items: [{ target: 'core', at: { x: 0, y: 0 } }],
}

const events: HistoricalEvent[] = sortEvents([
  {
    id: 'e3',
    title: 'Planet changes',
    date: { year: 2, month: 1, day: 1 },
    changes: [
      { op: 'status', target: 'planet', status: 'infected' },
      { op: 'move', target: 'planet', at: { around: 'core', radius: 100, angle: 90 } },
    ],
  },
  {
    id: 'e1',
    title: 'Shatter',
    date: { year: 1, month: 1, day: 1 },
    changes: [
      { op: 'disappear', target: 'core' },
      { op: 'appear', target: 'remains', at: { x: 0, y: 0 } },
    ],
  },
  {
    id: 'e2a',
    title: 'Planet forms',
    date: { year: 1, month: 6, day: 1 },
    changes: [{ op: 'appear', target: 'planet', at: { around: 'remains', radius: 100, angle: 0, path: true } }],
  },
  {
    id: 'e2b',
    title: 'Same date, other event',
    date: { year: 1, month: 6, day: 1 },
    changes: [{ op: 'appear', target: 'city', at: { on: 'planet' } }],
  },
  {
    id: 'e4',
    title: 'Recovery',
    date: { year: 3, month: 1, day: 1 },
    changes: [{ op: 'status', target: 'planet', status: 'recovered' }],
  },
])

const ids = (date: HistoricalEvent['date'] | null) => [
  ...reconstructState(initial, events, date).items.keys(),
]

describe('reconstructState', () => {
  it('returns the initial state before any event', () => {
    expect(ids(null)).toEqual(['core'])
    expect(ids({ year: 0, month: 1, day: 1 })).toEqual(['core'])
  })

  it('applies disappear and appear', () => {
    expect(ids({ year: 1, month: 1, day: 1 })).toEqual(['remains'])
  })

  it('applies every event on a date, so same-date events share one map', () => {
    const state = reconstructState(initial, events, { year: 1, month: 6, day: 1 })
    expect([...state.items.keys()]).toEqual(['remains', 'planet', 'city'])
    expect(state.warnings).toEqual([])
  })

  it('applies status changes and moves', () => {
    const state = reconstructState(initial, events, { year: 2, month: 1, day: 1 })
    const planet = state.items.get('planet')!
    expect(planet.status).toBe('infected')
    expect(planet.at).toEqual({ around: 'core', radius: 100, angle: 90 })
    expect(planet.since).toBe('e2a')
  })

  it('restores the earlier state when going back in time', () => {
    const later = reconstructState(initial, events, { year: 3, month: 1, day: 1 })
    expect(later.items.get('planet')!.status).toBe('recovered')
    const earlier = reconstructState(initial, events, { year: 1, month: 6, day: 1 })
    expect(earlier.items.get('planet')!.status).toBeUndefined()
    expect(earlier.items.get('core')).toBeUndefined()
    const first = reconstructState(initial, events, { year: 0, month: 1, day: 1 })
    expect([...first.items.keys()]).toEqual(['core'])
  })

  it('records warnings for changes to objects that are not on the map', () => {
    const state = reconstructState(
      initial,
      [{ id: 'bad', title: 'Bad', date: { year: 1, month: 1, day: 1 }, changes: [{ op: 'move', target: 'ghost', at: { x: 1, y: 1 } }] }],
      { year: 1, month: 1, day: 1 },
    )
    expect(state.warnings).toHaveLength(1)
  })
})

describe('size changes and centre orbits', () => {
  const evts: HistoricalEvent[] = [
    {
      id: 'a',
      title: 'Cloud appears',
      date: { year: 0, month: 1, day: 1 },
      changes: [
        { op: 'appear', target: 'cloud', at: { x: 0, y: 0 }, size: 100 },
        { op: 'appear', target: 'moon', at: { radius: 50, angle: 90, path: true } },
      ],
    },
    { id: 'b', title: 'Cloud spreads', date: { year: 0, month: 2, day: 1 }, changes: [{ op: 'resize', target: 'cloud', size: 900 }] },
  ]
  it('applies size overrides and restores them when going back', () => {
    expect(reconstructState({ items: [] }, evts, { year: 0, month: 1, day: 1 }).items.get('cloud')?.size).toBe(100)
    expect(reconstructState({ items: [] }, evts, { year: 0, month: 2, day: 1 }).items.get('cloud')?.size).toBe(900)
  })
  it('orbits the map centre when "around" is left out', () => {
    const state = reconstructState({ items: [] }, evts, { year: 0, month: 1, day: 1 })
    const { positions, warnings } = resolvePositions(state)
    expect(warnings).toEqual([])
    expect(positions.get('moon')!.y).toBeCloseTo(50)
    expect(positions.get('moon')!.orbit).toEqual({ cx: 0, cy: 0, r: 50 })
  })
})

describe('positions', () => {
  it('resolves absolute, orbital and pinned placements', () => {
    const state = reconstructState(initial, events, { year: 1, month: 6, day: 1 })
    const { positions, warnings } = resolvePositions(state)
    expect(warnings).toEqual([])
    expect(positions.get('remains')).toEqual({ x: 0, y: 0 })
    const planet = positions.get('planet')!
    expect(planet.x).toBeCloseTo(100)
    expect(planet.y).toBeCloseTo(0)
    expect(planet.orbit).toEqual({ cx: 0, cy: 0, r: 100 })
    expect(positions.get('city')).toMatchObject({ x: planet.x, y: planet.y, pinnedTo: 'planet' })
  })

  it('warns when an anchor is missing from the map', () => {
    // At year 2 the planet orbits "core", which disappeared in year 1.
    const state = reconstructState(initial, events, { year: 2, month: 1, day: 1 })
    const { warnings } = resolvePositions(state)
    expect(warnings.some((w) => w.includes('"core"'))).toBe(true)
  })

  it('resolves event marker placements', () => {
    const state = reconstructState(initial, events, { year: 1, month: 6, day: 1 })
    const { positions } = resolvePositions(state)
    expect(resolvePlacement({ on: 'remains' }, positions)).toMatchObject({ x: 0, y: 0 })
    expect(resolvePlacement({ on: 'missing' }, positions)).toBeUndefined()
    expect(resolvePlacement({ x: 5, y: 6 }, positions)).toEqual({ x: 5, y: 6 })
  })
})

describe('history helpers', () => {
  it('lists changes on a date across all events of that date', () => {
    const changes = changesOnDate(events, { year: 1, month: 6, day: 1 })
    expect(changes.map((c) => c.eventId)).toEqual(['e2a', 'e2b'])
  })

  it('finds the events that concern an entry', () => {
    expect(eventsConcerning(events, 'planet').map((e) => e.id)).toEqual(['e2a', 'e3', 'e4'])
    expect(firstAppearance(events, 'planet')?.id).toBe('e2a')
  })
})

describe('sample data replay', () => {
  const sorted = sortEvents(atlasData.events)

  it('replays every sample event without warnings', () => {
    for (const event of sorted) {
      const state = reconstructState(atlasData.initialState, sorted, event.date)
      expect(state.warnings, event.id).toEqual([])
      expect(resolvePositions(state).warnings, event.id).toEqual([])
    }
  })

  it('every selected sample date visibly differs from the previous date', () => {
    const dates = [...new Map(sorted.map((e) => [JSON.stringify(e.date), e.date])).values()]
    const snapshot = (d: (typeof dates)[number]) =>
      JSON.stringify([...reconstructState(atlasData.initialState, sorted, d).items.values()])
    for (let i = 1; i < dates.length; i++) {
      expect(snapshot(dates[i])).not.toEqual(snapshot(dates[i - 1]))
    }
  })
})
