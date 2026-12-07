/**
 * Data model for the Hex Mirror Atlas.
 *
 * Everything the atlas shows comes from the JSON files in `src/data/`.
 * These types describe the shape of those files. Visual components only
 * read this data; they never hard-code lore.
 */

/* ------------------------------------------------------------------ */
/* Calendar                                                            */
/* ------------------------------------------------------------------ */

/** A date in the fictional calendar, displayed as Year / Month / Day. */
export interface FictionalDate {
  year: number
  /** 1-based month number. */
  month: number
  /** 1-based day number. */
  day: number
}

export interface CalendarMonth {
  /** Optional display name. When missing, the month number is shown. */
  name?: string
  days: number
}

export interface CalendarConfig {
  /** True while the real calendar rules are still undecided. */
  placeholder?: boolean
  note?: string
  labels: { year: string; month: string; day: string }
  months: CalendarMonth[]
}

/* ------------------------------------------------------------------ */
/* Site settings                                                       */
/* ------------------------------------------------------------------ */

export interface StatusStyle {
  label: string
  /** CSS colour used for the status ring and badge on the map. */
  color: string
}

export interface SiteConfig {
  title: string
  tagline?: string
  /** Optional logo image path. Any aspect ratio; the header adapts. */
  logo?: string
  /** Shows a "sample data" badge while the atlas uses temporary test content. */
  sampleData?: boolean
  /** Shows empty image slots (and the local preview button) while building. */
  showImagePlaceholders?: boolean
  playbackIntervalMs: number
  map: {
    /** Half-width of the visible world, in map units, used for the default view. */
    extent: number
    gridStep: number
    ringStep: number
  }
  /** Visual style for every status an object can have (e.g. infected). */
  statuses: Record<string, StatusStyle>
}

/* ------------------------------------------------------------------ */
/* Entries                                                             */
/* ------------------------------------------------------------------ */

/**
 * An image reference. `src` may be left empty: the atlas then shows an
 * empty image slot. Once a file is added, every container adapts to the
 * image's real aspect ratio, so any shape of artwork can be used.
 */
export interface ImageRef {
  src?: string
  alt?: string
  caption?: string
  credit?: string
}

export interface ExternalLink {
  label: string
  url: string
}

/** Fields shared by every entry in every collection. */
export interface EntryBase {
  /** Unique across ALL collections. Used in URLs and references. */
  id: string
  title: string
  summary?: string
  /** Paragraphs of the main text. */
  body?: string[]
  /** The first image is the main (hero) image of the entry. */
  images?: ImageRef[]
  /** IDs of related entries in any collection. */
  related?: string[]
  links?: ExternalLink[]
  /** Marks temporary test content that is not official lore. */
  sample?: boolean
}

/** Where something sits on the map. */
export type Placement =
  /** Absolute map coordinates. (0, 0) is the centre of the map. */
  | { x: number; y: number }
  /**
   * On a circle around another map object, or around the map centre when
   * `around` is left out. `angle` is in degrees, 0 = east, 90 = south
   * (screen coordinates). `path` draws the orbital path.
   */
  | { around?: string; radius: number; angle: number; path?: boolean }
  /** Pinned to another map object (used for markers). */
  | { on: string }

/** One change to the map, recorded on a historical event. */
export type MapChange =
  /** `size` (map units) overrides the object's default `map.size`. */
  | { op: 'appear'; target: string; at: Placement; status?: string; size?: number }
  | { op: 'disappear'; target: string }
  | { op: 'move'; target: string; at: Placement }
  | { op: 'resize'; target: string; size: number }
  | { op: 'status'; target: string; status: string | null }

export interface HistoricalEvent extends EntryBase {
  date: FictionalDate
  /** Where the event's own marker is shown while its date is selected. */
  at?: Placement
  /** Changes this event makes to the map. */
  changes?: MapChange[]
}

/** How a celestial object is drawn on the map. */
export interface MapArt {
  /** Image used on the map. Leave empty to show an image slot. */
  image?: string
  /** Optional alternative images per status, e.g. `{ "infected": "…" }`. */
  statusImages?: Record<string, string>
  /** Size in map units. The image is fitted inside a size × size box. */
  size: number
  /** Colour of the empty image slot, so objects can be told apart before art exists. */
  tint?: string
  /**
   * Drawing order. Negative layers are drawn underneath orbits and other
   * objects (e.g. clouds or webs spanning the galaxy). Default 0.
   */
  layer?: number
  /** Small object (e.g. a moon): its name only shows on hover or selection. */
  minor?: boolean
}

/** Planets, the Hex Mirror object, fragments, Black Eye Matter, … */
export interface CelestialBody extends EntryBase {
  kind: string
  map: MapArt
}

/** Countries, cities, facilities and other places (shown as markers). */
export interface Location extends EntryBase {
  kind?: string
}

export interface Character extends EntryBase {
  /** ID of the character's home location or planet. */
  home?: string
}

export interface LogDocument extends EntryBase {
  documentType?: string
  author?: string
  recordDate?: FictionalDate
}

export interface Project extends EntryBase {
  /** game, song, video, animation, artwork, … */
  projectType: string
  url?: string
}

export interface InitialStateItem {
  target: string
  at: Placement
  status?: string
}

export interface InitialState {
  note?: string
  items: InitialStateItem[]
}

/* ------------------------------------------------------------------ */
/* Aggregates                                                          */
/* ------------------------------------------------------------------ */

export type Category = 'event' | 'location' | 'character' | 'log' | 'project'

export type CollectionName =
  | 'events'
  | 'bodies'
  | 'locations'
  | 'characters'
  | 'logs'
  | 'projects'

export type EntryRecord =
  | { category: 'event'; collection: 'events'; entry: HistoricalEvent }
  | { category: 'location'; collection: 'bodies'; entry: CelestialBody }
  | { category: 'location'; collection: 'locations'; entry: Location }
  | { category: 'character'; collection: 'characters'; entry: Character }
  | { category: 'log'; collection: 'logs'; entry: LogDocument }
  | { category: 'project'; collection: 'projects'; entry: Project }

export interface AtlasData {
  site: SiteConfig
  calendar: CalendarConfig
  initialState: InitialState
  events: HistoricalEvent[]
  bodies: CelestialBody[]
  locations: Location[]
  characters: Character[]
  logs: LogDocument[]
  projects: Project[]
}
