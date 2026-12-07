import { validateDate } from './calendar'
import type { AtlasData, Category, EntryRecord, MapChange, Placement } from './types'

export type Registry = Map<string, EntryRecord>

/** Builds one lookup table of every entry in every collection, keyed by ID. */
export function buildRegistry(data: AtlasData): Registry {
  const registry: Registry = new Map()
  const add = (record: EntryRecord) => {
    if (!registry.has(record.entry.id)) registry.set(record.entry.id, record)
  }
  data.events.forEach((entry) => add({ category: 'event', collection: 'events', entry }))
  data.bodies.forEach((entry) => add({ category: 'location', collection: 'bodies', entry }))
  data.locations.forEach((entry) => add({ category: 'location', collection: 'locations', entry }))
  data.characters.forEach((entry) => add({ category: 'character', collection: 'characters', entry }))
  data.logs.forEach((entry) => add({ category: 'log', collection: 'logs', entry }))
  data.projects.forEach((entry) => add({ category: 'project', collection: 'projects', entry }))
  return registry
}

export const CATEGORY_LABELS: Record<Category, string> = {
  event: 'Event',
  location: 'Location',
  character: 'Character',
  log: 'Log / Document',
  project: 'Project',
}

/** A readable sub-type, e.g. "Planet", "City", "Game". */
export function entryKind(record: EntryRecord): string | undefined {
  const raw =
    record.collection === 'bodies'
      ? record.entry.kind
      : record.collection === 'locations'
        ? record.entry.kind
        : record.collection === 'logs'
          ? record.entry.documentType
          : record.collection === 'projects'
            ? record.entry.projectType
            : undefined
  if (!raw) return undefined
  return raw
    .split(/[-_\s]+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

/** Human-readable description of one map change, for the information panel. */
export function describeChange(change: MapChange, registry: Registry, statusLabel: (s: string) => string): string {
  const name = registry.get(change.target)?.entry.title ?? change.target
  switch (change.op) {
    case 'appear':
      return `${name} appears on the map${change.status ? ` (${statusLabel(change.status)})` : ''}`
    case 'disappear':
      return `${name} is removed from the map`
    case 'move':
      return `${name} moves to a new position`
    case 'resize':
      return `${name} changes size`
    case 'status':
      return change.status
        ? `${name}: status becomes ${statusLabel(change.status)}`
        : `${name}: status cleared`
  }
}

export interface ValidationReport {
  errors: string[]
  warnings: string[]
}

function placementRefs(p: Placement): string[] {
  if ('radius' in p) return p.around ? [p.around] : []
  if ('on' in p) return [p.on]
  return []
}

/**
 * Checks the JSON data for mistakes: duplicate IDs, broken references,
 * dates outside the calendar, unknown statuses and unknown change types.
 * Run by the test suite and logged to the browser console in development.
 */
export function validateAtlas(data: AtlasData): ValidationReport {
  const errors: string[] = []
  const warnings: string[] = []

  const all: { id: string; collection: string }[] = [
    ...data.events.map((e) => ({ id: e.id, collection: 'events' })),
    ...data.bodies.map((e) => ({ id: e.id, collection: 'bodies' })),
    ...data.locations.map((e) => ({ id: e.id, collection: 'locations' })),
    ...data.characters.map((e) => ({ id: e.id, collection: 'characters' })),
    ...data.logs.map((e) => ({ id: e.id, collection: 'logs' })),
    ...data.projects.map((e) => ({ id: e.id, collection: 'projects' })),
  ]
  const seen = new Map<string, string>()
  for (const { id, collection } of all) {
    if (!id || typeof id !== 'string') {
      errors.push(`${collection}: an entry has no "id"`)
      continue
    }
    const previous = seen.get(id)
    if (previous) errors.push(`duplicate id "${id}" (in ${previous} and ${collection})`)
    else seen.set(id, collection)
  }

  const bodyIds = new Set(data.bodies.map((b) => b.id))
  const mappable = new Set(
    [...data.bodies, ...data.locations, ...data.characters, ...data.logs, ...data.projects].map(
      (e) => e.id,
    ),
  )
  const statuses = new Set(Object.keys(data.site.statuses))

  const checkPlacement = (p: Placement, where: string) => {
    for (const ref of placementRefs(p)) {
      if (!bodyIds.has(ref)) errors.push(`${where}: placement refers to unknown map object "${ref}"`)
    }
    if ('radius' in p && !(p.radius >= 0)) errors.push(`${where}: "radius" must be 0 or more`)
  }
  const checkStatus = (status: string | null | undefined, where: string) => {
    if (status && !statuses.has(status)) {
      warnings.push(`${where}: status "${status}" has no style in site.json "statuses"`)
    }
  }

  data.initialState.items.forEach((item, i) => {
    const where = `initial-state item ${i + 1}`
    if (!mappable.has(item.target)) errors.push(`${where}: unknown target "${item.target}"`)
    checkPlacement(item.at, where)
    checkStatus(item.status, where)
  })

  const knownOps = new Set(['appear', 'disappear', 'move', 'resize', 'status'])
  for (const event of data.events) {
    const where = `event "${event.id}"`
    if (!event.title) errors.push(`${where}: missing "title"`)
    if (!event.date) {
      errors.push(`${where}: missing "date"`)
    } else {
      const problem = validateDate(event.date, data.calendar)
      if (problem) errors.push(`${where}: date ${problem}`)
    }
    if (event.at) checkPlacement(event.at, `${where} marker`)
    ;(event.changes ?? []).forEach((change, i) => {
      const cw = `${where} change ${i + 1}`
      if (!knownOps.has(change.op)) {
        errors.push(`${cw}: unknown op "${(change as { op: string }).op}"`)
        return
      }
      if (!mappable.has(change.target)) errors.push(`${cw}: unknown target "${change.target}"`)
      if (change.op === 'appear' || change.op === 'move') checkPlacement(change.at, cw)
      if ((change.op === 'appear' || change.op === 'resize') && change.size !== undefined && !(change.size > 0)) {
        errors.push(`${cw}: "size" must be greater than 0`)
      }
      if (change.op === 'appear' || change.op === 'status') checkStatus(change.status, cw)
    })
  }

  const allEntries = [
    ...data.events,
    ...data.bodies,
    ...data.locations,
    ...data.characters,
    ...data.logs,
    ...data.projects,
  ]
  for (const entry of allEntries) {
    for (const ref of entry.related ?? []) {
      if (!seen.has(ref)) errors.push(`"${entry.id}": related entry "${ref}" does not exist`)
    }
  }
  for (const c of data.characters) {
    if (c.home && !seen.has(c.home)) errors.push(`character "${c.id}": home "${c.home}" does not exist`)
  }
  for (const b of data.bodies) {
    if (!(b.map?.size > 0)) errors.push(`body "${b.id}": map.size must be greater than 0`)
  }
  for (const l of data.logs) {
    if (l.recordDate) {
      const problem = validateDate(l.recordDate, data.calendar)
      if (problem) errors.push(`log "${l.id}": recordDate ${problem}`)
    }
  }

  return { errors, warnings }
}
