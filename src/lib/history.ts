import { compareDates, sameDate } from './calendar'
import type {
  FictionalDate,
  HistoricalEvent,
  InitialState,
  MapChange,
  Placement,
} from './types'

/** One object or marker present on the map at a given moment. */
export interface ItemState {
  id: string
  at: Placement
  status?: string
  /** Size override in map units (undefined = the object's default size). */
  size?: number
  /** ID of the event that put the item on the map (undefined = initial state). */
  since?: string
}

export interface MapState {
  /** Items currently on the map, in the order they appeared. */
  items: Map<string, ItemState>
  /** Problems found while replaying history (e.g. moving a missing object). */
  warnings: string[]
}

export interface AppliedChange {
  eventId: string
  change: MapChange
}

function applyChange(state: MapState, change: MapChange, eventId: string): void {
  const existing = state.items.get(change.target)
  const where = `event "${eventId}"`
  switch (change.op) {
    case 'appear': {
      if (existing) {
        state.warnings.push(`${where}: "${change.target}" appears but is already on the map`)
      }
      state.items.set(change.target, {
        id: change.target,
        at: change.at,
        status: change.status,
        size: change.size,
        since: eventId,
      })
      break
    }
    case 'disappear': {
      if (!existing) {
        state.warnings.push(`${where}: "${change.target}" disappears but is not on the map`)
      }
      state.items.delete(change.target)
      break
    }
    case 'move': {
      if (!existing) {
        state.warnings.push(`${where}: "${change.target}" moves but is not on the map`)
        break
      }
      state.items.set(change.target, { ...existing, at: change.at })
      break
    }
    case 'resize': {
      if (!existing) {
        state.warnings.push(`${where}: "${change.target}" changes size but is not on the map`)
        break
      }
      state.items.set(change.target, { ...existing, size: change.size })
      break
    }
    case 'status': {
      if (!existing) {
        state.warnings.push(`${where}: status of "${change.target}" changes but it is not on the map`)
        break
      }
      state.items.set(change.target, { ...existing, status: change.status ?? undefined })
      break
    }
  }
}

/**
 * Rebuilds the map as it looked on `date`: starts from the initial state
 * and replays every change from every event up to and including that date.
 *
 * The state depends only on the date, never on which event of that date is
 * selected, so events that share a date share the same map.
 * Pass `null` to get the initial state before any recorded event.
 */
export function reconstructState(
  initial: InitialState,
  sortedEvents: readonly HistoricalEvent[],
  date: FictionalDate | null,
): MapState {
  const state: MapState = { items: new Map(), warnings: [] }
  for (const item of initial.items) {
    state.items.set(item.target, { id: item.target, at: item.at, status: item.status })
  }
  if (date === null) return state
  for (const event of sortedEvents) {
    if (compareDates(event.date, date) > 0) break
    for (const change of event.changes ?? []) {
      applyChange(state, change, event.id)
    }
  }
  return state
}

/** Every change recorded on the given date, in replay order. */
export function changesOnDate(
  sortedEvents: readonly HistoricalEvent[],
  date: FictionalDate,
): AppliedChange[] {
  return sortedEvents
    .filter((e) => sameDate(e.date, date))
    .flatMap((e) => (e.changes ?? []).map((change) => ({ eventId: e.id, change })))
}

/** Events that change the given entry on the map or list it as related. */
export function eventsConcerning(
  sortedEvents: readonly HistoricalEvent[],
  id: string,
): HistoricalEvent[] {
  return sortedEvents.filter(
    (e) =>
      e.id !== id &&
      ((e.changes ?? []).some((c) => c.target === id) || (e.related ?? []).includes(id)),
  )
}

/** The first event that makes the entry appear on the map, if any. */
export function firstAppearance(
  sortedEvents: readonly HistoricalEvent[],
  id: string,
): HistoricalEvent | undefined {
  return sortedEvents.find((e) =>
    (e.changes ?? []).some((c) => c.op === 'appear' && c.target === id),
  )
}

/* ------------------------------------------------------------------ */
/* Positions                                                           */
/* ------------------------------------------------------------------ */

export interface ResolvedPosition {
  x: number
  y: number
  /** For `around` placements drawn with a path: the orbit to draw. */
  orbit?: { cx: number; cy: number; r: number }
  /** For `on` placements: the object this item is pinned to. */
  pinnedTo?: string
}

function isAround(p: Placement): p is Extract<Placement, { radius: number }> {
  return 'radius' in p
}
function isOn(p: Placement): p is Extract<Placement, { on: string }> {
  return 'on' in p
}

/**
 * Converts every item's placement into map coordinates. Items placed
 * relative to an object that is not on the map fall back to the centre
 * and produce a warning.
 */
export function resolvePositions(state: MapState): {
  positions: Map<string, ResolvedPosition>
  warnings: string[]
} {
  const positions = new Map<string, ResolvedPosition>()
  const warnings: string[] = []
  const visiting = new Set<string>()

  const resolve = (id: string): ResolvedPosition => {
    const known = positions.get(id)
    if (known) return known
    const item = state.items.get(id)
    if (!item) return { x: 0, y: 0 }
    if (visiting.has(id)) {
      warnings.push(`placement of "${id}" refers to itself in a loop`)
      return { x: 0, y: 0 }
    }
    visiting.add(id)
    let result: ResolvedPosition
    const p = item.at
    if (isAround(p) || isOn(p)) {
      const anchorId = isAround(p) ? p.around : p.on
      if (anchorId !== undefined && !state.items.has(anchorId)) {
        warnings.push(`"${id}" is placed relative to "${anchorId}", which is not on the map`)
      }
      const anchor =
        anchorId !== undefined && state.items.has(anchorId) ? resolve(anchorId) : { x: 0, y: 0 }
      if (isAround(p)) {
        const rad = (p.angle * Math.PI) / 180
        result = {
          x: anchor.x + p.radius * Math.cos(rad),
          y: anchor.y + p.radius * Math.sin(rad),
          orbit: p.path ? { cx: anchor.x, cy: anchor.y, r: p.radius } : undefined,
        }
      } else {
        result = { x: anchor.x, y: anchor.y, pinnedTo: anchorId as string }
      }
    } else {
      result = { x: p.x, y: p.y }
    }
    visiting.delete(id)
    positions.set(id, result)
    return result
  }

  for (const id of state.items.keys()) resolve(id)
  return { positions, warnings }
}

/** Resolves a single placement (e.g. an event marker) against a map state. */
export function resolvePlacement(
  placement: Placement,
  positions: Map<string, ResolvedPosition>,
): ResolvedPosition | undefined {
  if (isOn(placement)) {
    const anchor = positions.get(placement.on)
    return anchor ? { x: anchor.x, y: anchor.y, pinnedTo: placement.on } : undefined
  }
  if (isAround(placement)) {
    const anchor = placement.around === undefined ? { x: 0, y: 0 } : positions.get(placement.around)
    if (!anchor) return undefined
    const rad = (placement.angle * Math.PI) / 180
    return {
      x: anchor.x + placement.radius * Math.cos(rad),
      y: anchor.y + placement.radius * Math.sin(rad),
    }
  }
  return { x: placement.x, y: placement.y }
}
