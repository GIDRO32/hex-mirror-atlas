/**
 * Loads every JSON collection into one typed object.
 * To add lore, edit the JSON files next to this file; no code changes needed.
 */
import type {
  AtlasData,
  CalendarConfig,
  CelestialBody,
  Character,
  HistoricalEvent,
  InitialState,
  Location,
  LogDocument,
  Project,
  SiteConfig,
} from '../lib/types'
import bodies from './bodies.json'
import calendar from './calendar.json'
import characters from './characters.json'
import events from './events.json'
import initialState from './initial-state.json'
import locations from './locations.json'
import logs from './logs.json'
import projects from './projects.json'
import site from './site.json'

export const atlasData: AtlasData = {
  site: site as SiteConfig,
  calendar: calendar as CalendarConfig,
  initialState: initialState as unknown as InitialState,
  events: events as unknown as HistoricalEvent[],
  bodies: bodies as unknown as CelestialBody[],
  locations: locations as Location[],
  characters: characters as Character[],
  logs: logs as LogDocument[],
  projects: projects as Project[],
}
