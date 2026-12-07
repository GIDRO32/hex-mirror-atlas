import type { ReactNode } from 'react'
import { formatDateLong } from '../lib/calendar'
import { CATEGORY_LABELS, describeChange, entryKind, type Registry } from '../lib/entries'
import { eventsConcerning, firstAppearance, type MapState } from '../lib/history'
import { mapArtSlot, useImagePreviewStore, usePreviewSrc } from '../lib/imagePreview'
import { aspectOf, useImageMeta } from '../lib/images'
import type { AtlasData, Category, EntryRecord, HistoricalEvent, ImageRef } from '../lib/types'
import { IconClose, IconExternal } from './icons'
import { ImageSlot } from './ImageSlot'
import './InfoPanel.css'

interface InfoPanelProps {
  record: EntryRecord
  data: AtlasData
  registry: Registry
  sorted: HistoricalEvent[]
  state: MapState
  dateEvents: HistoricalEvent[]
  selectedEventId: string
  onOpen: (id: string) => void
  onClose: () => void
}

const HERO_LABELS: Record<Category, string> = {
  event: 'Event illustration',
  location: 'Location image',
  character: 'Character portrait',
  log: 'Document image',
  project: 'Promotional image',
}

interface Hero {
  slotKey: string
  src?: string
  image?: ImageRef
  label: string
}

/** The entry's main image: its first image, or a celestial body's map artwork. */
function heroFor(record: EntryRecord, state: MapState): Hero {
  const { entry } = record
  const first = entry.images?.[0]
  if (first) {
    return { slotKey: `${entry.id}:image-0`, src: first.src, image: first, label: HERO_LABELS[record.category] }
  }
  if (record.collection === 'bodies') {
    const status = state.items.get(entry.id)?.status
    const art = record.entry.map
    return {
      slotKey: mapArtSlot(entry.id),
      src: (status && art.statusImages?.[status]) || art.image,
      label: `${entryKind(record) ?? 'Object'} artwork — also shown on the map`,
    }
  }
  return { slotKey: `${entry.id}:image-0`, label: HERO_LABELS[record.category] }
}

/**
 * Information panel. Its width and layout follow the main image's aspect
 * ratio: wide images sit on top, tall images sit beside the text.
 */
export function InfoPanel(props: InfoPanelProps) {
  const { record, registry, state, onOpen, onClose } = props
  const { entry, category } = record
  const hero = heroFor(record, state)
  const { enabled: placeholders } = useImagePreviewStore()
  const heroSrc = usePreviewSrc(hero.slotKey, hero.src)
  const heroMeta = useImageMeta(heroSrc)
  const showHero = Boolean(heroSrc) || placeholders
  const aspect = showHero ? aspectOf(heroMeta) : 'hidden'
  const kind = entryKind(record)

  return (
    <aside className="panel" data-aspect={aspect} data-category={category} aria-label={`${CATEGORY_LABELS[category]}: ${entry.title}`}>
      <div className="panel__bar">
        <span className={`cat-chip cat-chip--${category}`}>{CATEGORY_LABELS[category]}</span>
        {kind && <span className="panel__kind">{kind}</span>}
        {entry.sample && (
          <span className="badge badge--sample" title="Temporary test content, not official lore">
            Sample
          </span>
        )}
        <button type="button" className="icon-btn panel__close" onClick={onClose} aria-label="Close and return to the map" title="Close (Esc)">
          <IconClose />
        </button>
      </div>

      <div className="panel__scroll" key={entry.id}>
        <div className="panel__layout">
          {showHero && (
            <div className="panel__media">
              <ImageSlot
                slotKey={hero.slotKey}
                src={hero.src}
                alt={hero.image?.alt ?? entry.title}
                caption={hero.image?.caption}
                credit={hero.image?.credit}
                placeholderLabel={hero.label}
                placeholderRatio={category === 'character' ? 4 / 5 : 16 / 9}
              />
            </div>
          )}
          <div className="panel__content">
            <h2 className="panel__title">{entry.title}</h2>
            {record.collection === 'events' && (
              <div className="panel__date mono">{formatDateLong(record.entry.date, props.data.calendar)}</div>
            )}
            {entry.summary && <p className="panel__lead">{entry.summary}</p>}

            {record.collection === 'events' ? (
              <EventDetails {...props} event={record.entry} />
            ) : (
              <MapPresence {...props} />
            )}

            {record.collection === 'characters' && record.entry.home && (
              <Section title="Home">
                <Chips ids={[record.entry.home]} registry={registry} onOpen={onOpen} />
              </Section>
            )}

            {record.collection === 'logs' ? (
              <ArchiveRecord record={record} data={props.data} />
            ) : (
              entry.body?.map((p, i) => (
                <p key={i} className="panel__p">
                  {p}
                </p>
              ))
            )}

            {record.collection === 'projects' && (
              <div className="panel__cta">
                {record.entry.url ? (
                  <a className="cta" href={record.entry.url} target="_blank" rel="noopener noreferrer">
                    Open {entryKind(record)?.toLowerCase() ?? 'project'} <IconExternal />
                  </a>
                ) : (
                  <span className="cta cta--disabled">Link not available yet</span>
                )}
              </div>
            )}

            {record.collection !== 'events' && <EntryHistory {...props} />}

            {entry.images && entry.images.length > 1 && (
              <Section title="Gallery">
                <Gallery id={entry.id} images={entry.images.slice(1)} />
              </Section>
            )}

            {entry.related && entry.related.length > 0 && (
              <Section title="Related entries">
                <Chips ids={entry.related} registry={registry} onOpen={onOpen} />
              </Section>
            )}

            {entry.links && entry.links.length > 0 && (
              <Section title="Links">
                <ul className="panel__links">
                  {entry.links.map((l) => (
                    <li key={l.url}>
                      <a href={l.url} target="_blank" rel="noopener noreferrer">
                        {l.label} <IconExternal />
                      </a>
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            <button type="button" className="panel__back" onClick={onClose}>
              ← Back to the galaxy map
            </button>
          </div>
        </div>
      </div>
    </aside>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="panel__section">
      <h3>{title}</h3>
      {children}
    </section>
  )
}

function Chips({ ids, registry, onOpen }: { ids: string[]; registry: Registry; onOpen: (id: string) => void }) {
  return (
    <ul className="chips">
      {ids.map((id) => {
        const rec = registry.get(id)
        if (!rec) return null
        return (
          <li key={id}>
            <button type="button" className={`chip chip--${rec.category}`} onClick={() => onOpen(id)}>
              <span className="chip__dot" aria-hidden="true" />
              <span className="sr-only">{CATEGORY_LABELS[rec.category]}: </span>
              {rec.entry.title}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

function EventDetails({
  event,
  registry,
  dateEvents,
  data,
  onOpen,
}: InfoPanelProps & { event: HistoricalEvent }) {
  const statusLabel = (s: string) => data.site.statuses[s]?.label ?? s
  return (
    <>
      {dateEvents.length > 1 && (
        <Section title={`Events on this date (${dateEvents.length})`}>
          <ol className="same-date">
            {dateEvents.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  className={e.id === event.id ? 'is-current' : ''}
                  aria-current={e.id === event.id ? 'true' : undefined}
                  onClick={() => onOpen(e.id)}
                >
                  {e.title}
                </button>
              </li>
            ))}
          </ol>
          <p className="panel__note">These events share one map state; only the information changes.</p>
        </Section>
      )}
      {event.changes && event.changes.length > 0 && (
        <Section title="Map changes recorded by this event">
          <ul className="changes">
            {event.changes.map((c, i) => (
              <li key={i} className={`changes__item changes__item--${c.op}`}>
                <span className="changes__op mono">{c.op}</span>
                <button type="button" onClick={() => onOpen(c.target)}>
                  {describeChange(c, registry, statusLabel)}
                </button>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  )
}

function MapPresence({ record, state, sorted, data, onOpen }: InfoPanelProps) {
  const id = record.entry.id
  const item = state.items.get(id)
  const appears = firstAppearance(sorted, id)
  const inInitial = data.initialState.items.some((i) => i.target === id)
  if (!item && !appears && !inInitial) return null
  const status = item?.status ? data.site.statuses[item.status] : undefined
  const since = item?.since ? sorted.find((e) => e.id === item.since) : undefined

  return (
    <div className={`presence${item ? ' presence--on' : ''}`}>
      <span className="presence__dot" aria-hidden="true" />
      {item ? (
        <span>
          On the map at the selected date
          {status && (
            <span className="presence__status" style={{ color: status.color, borderColor: status.color }}>
              {status.label}
            </span>
          )}
          {since && (
            <>
              {' '}· since{' '}
              <button type="button" className="linklike" onClick={() => onOpen(since.id)}>
                {formatDateLong(since.date, data.calendar)}
              </button>
            </>
          )}
        </span>
      ) : (
        <span>
          Not on the map at the selected date
          {appears && (
            <>
              {' '}· first appears{' '}
              <button type="button" className="linklike" onClick={() => onOpen(appears.id)}>
                {formatDateLong(appears.date, data.calendar)}
              </button>
            </>
          )}
        </span>
      )}
    </div>
  )
}

function EntryHistory({ record, sorted, selectedEventId, data, onOpen }: InfoPanelProps) {
  const history = eventsConcerning(sorted, record.entry.id)
  if (history.length === 0) return null
  return (
    <Section title="History">
      <ol className="history">
        {history.map((e) => (
          <li key={e.id}>
            <button
              type="button"
              className={e.id === selectedEventId ? 'is-current' : ''}
              onClick={() => onOpen(e.id)}
            >
              <span className="history__date mono">{formatDateLong(e.date, data.calendar)}</span>
              <span>{e.title}</span>
            </button>
          </li>
        ))}
      </ol>
    </Section>
  )
}

function ArchiveRecord({ record, data }: { record: Extract<EntryRecord, { collection: 'logs' }>; data: AtlasData }) {
  const log = record.entry
  return (
    <div className="archive">
      <dl className="archive__meta mono">
        <dt>Record</dt>
        <dd>{log.id}</dd>
        {log.documentType && (
          <>
            <dt>Type</dt>
            <dd>{entryKind(record)}</dd>
          </>
        )}
        {log.author && (
          <>
            <dt>Author</dt>
            <dd>{log.author}</dd>
          </>
        )}
        {log.recordDate && (
          <>
            <dt>Dated</dt>
            <dd>{formatDateLong(log.recordDate, data.calendar)}</dd>
          </>
        )}
      </dl>
      <div className="archive__body">
        {log.body?.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
    </div>
  )
}

/** Justified gallery: each tile's width follows its image's aspect ratio. */
function Gallery({ id, images }: { id: string; images: ImageRef[] }) {
  return (
    <div className="gallery">
      {images.map((img, i) => (
        <GalleryItem key={i} slotKey={`${id}:image-${i + 1}`} image={img} />
      ))}
    </div>
  )
}

function GalleryItem({ slotKey, image }: { slotKey: string; image: ImageRef }) {
  const src = usePreviewSrc(slotKey, image.src)
  const meta = useImageMeta(src)
  const ratio = meta.status === 'loaded' ? meta.ratio : 4 / 3
  return (
    <div className="gallery__item" style={{ flexGrow: ratio, flexBasis: `${ratio * 110}px` }}>
      <ImageSlot
        slotKey={slotKey}
        src={image.src}
        alt={image.alt}
        caption={image.caption}
        credit={image.credit}
        placeholderLabel={image.caption ?? 'Gallery image'}
        placeholderRatio={4 / 3}
      />
    </div>
  )
}
