import type { Registry } from './entries'
import { resolvePlacement, resolvePositions, type MapState } from './history'
import type { Category, CelestialBody, HistoricalEvent } from './types'

/**
 * Turns a reconstructed map state into plain drawing instructions for the
 * map component. Kept separate from React so it can be tested.
 */

export interface BodyModel {
  id: string
  body: CelestialBody
  x: number
  y: number
  /** Current size in map units (default size or an override from history). */
  size: number
  status?: string
  /** Changed by an event on the selected date. */
  changed: boolean
}

export interface GhostModel {
  id: string
  body: CelestialBody
  x: number
  y: number
  size: number
}

export interface OrbitModel {
  id: string
  cx: number
  cy: number
  r: number
}

export interface MarkerModel {
  key: string
  entryId: string
  category: Category
  title: string
  x: number
  y: number
  /** The map object the marker is pinned to, if any. */
  pinnedTo?: string
  /** Radius (map units) of the object it is pinned to. */
  anchorRadius: number
  /** Position index around the pinned object, so markers do not overlap. */
  slot: number
  isEvent: boolean
  isSelectedEvent: boolean
  changed: boolean
}

export interface MapModel {
  bodies: BodyModel[]
  ghosts: GhostModel[]
  orbits: OrbitModel[]
  markers: MarkerModel[]
  warnings: string[]
}

export function buildMapModel(args: {
  state: MapState
  /** State at the previous recorded date, used to show what was just removed. */
  previous: MapState | null
  registry: Registry
  dateEvents: readonly HistoricalEvent[]
  selectedEventId: string
  changedIds: ReadonlySet<string>
}): MapModel {
  const { state, previous, registry, dateEvents, selectedEventId, changedIds } = args
  const { positions, warnings } = resolvePositions(state)

  const bodyOf = (id: string): CelestialBody | undefined => {
    const rec = registry.get(id)
    return rec?.collection === 'bodies' ? rec.entry : undefined
  }

  const bodies: BodyModel[] = []
  const orbits: OrbitModel[] = []
  const markers: MarkerModel[] = []
  const slots = new Map<string, number>()
  const nextSlot = (anchor: string) => {
    const n = slots.get(anchor) ?? 0
    slots.set(anchor, n + 1)
    return n
  }
  const radiusOf = (id: string | undefined) =>
    id ? (state.items.get(id)?.size ?? bodyOf(id)?.map.size ?? 0) / 2 : 0

  // Event markers first, so they take the first slot around their object.
  for (const event of dateEvents) {
    if (!event.at) continue
    const pos = resolvePlacement(event.at, positions)
    if (!pos) {
      warnings.push(`event "${event.id}": marker anchor is not on the map at this date`)
      continue
    }
    markers.push({
      key: `event:${event.id}`,
      entryId: event.id,
      category: 'event',
      title: event.title,
      x: pos.x,
      y: pos.y,
      pinnedTo: pos.pinnedTo,
      anchorRadius: radiusOf(pos.pinnedTo),
      slot: pos.pinnedTo ? nextSlot(pos.pinnedTo) : 0,
      isEvent: true,
      isSelectedEvent: event.id === selectedEventId,
      changed: false,
    })
  }

  for (const item of state.items.values()) {
    const pos = positions.get(item.id)!
    const body = bodyOf(item.id)
    if (body) {
      bodies.push({
        id: item.id,
        body,
        x: pos.x,
        y: pos.y,
        size: item.size ?? body.map.size,
        status: item.status,
        changed: changedIds.has(item.id),
      })
      if (pos.orbit) orbits.push({ id: item.id, ...pos.orbit })
      continue
    }
    const rec = registry.get(item.id)
    if (!rec) {
      warnings.push(`"${item.id}" is on the map but has no entry`)
      continue
    }
    markers.push({
      key: `item:${item.id}`,
      entryId: item.id,
      category: rec.category,
      title: rec.entry.title,
      x: pos.x,
      y: pos.y,
      pinnedTo: pos.pinnedTo,
      anchorRadius: radiusOf(pos.pinnedTo),
      slot: pos.pinnedTo ? nextSlot(pos.pinnedTo) : 0,
      isEvent: false,
      isSelectedEvent: false,
      changed: changedIds.has(item.id),
    })
  }

  const ghosts: GhostModel[] = []
  if (previous) {
    const prevPositions = resolvePositions(previous).positions
    for (const id of previous.items.keys()) {
      if (state.items.has(id)) continue
      const body = bodyOf(id)
      const pos = prevPositions.get(id)
      const size = previous.items.get(id)?.size ?? body?.map.size ?? 0
      if (body && pos) ghosts.push({ id, body, x: pos.x, y: pos.y, size })
    }
  }

  // Lower layers first; the sort is stable, so appearance order is kept within a layer.
  bodies.sort((a, b) => (a.body.map.layer ?? 0) - (b.body.map.layer ?? 0))

  return { bodies, ghosts, orbits, markers, warnings }
}

/** Screen-pixel offset of a pinned marker from its object's centre. */
export function pinnedOffset(m: Pick<MarkerModel, 'pinnedTo' | 'anchorRadius' | 'slot'>, k: number) {
  if (!m.pinnedTo) return { x: 0, y: 0 }
  const distance = m.anchorRadius * k + 18
  // Keep neighbouring markers at least 24px apart (straight-line), even
  // around small objects. The overlap chooser only opens below 22px.
  const step = Math.max((32 * Math.PI) / 180, 2 * Math.asin(Math.min(1, 12 / distance)))
  // Start at the upper right and continue over the top, away from the label below.
  const angle = (-40 * Math.PI) / 180 - m.slot * step
  return { x: distance * Math.cos(angle), y: distance * Math.sin(angle) }
}
