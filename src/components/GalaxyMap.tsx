import { select } from 'd3-selection'
import 'd3-transition'
import { zoom as d3zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3-zoom'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { CATEGORY_LABELS } from '../lib/entries'
import { mapArtSlot, usePreviewSrc } from '../lib/imagePreview'
import { assetUrl, fitInBox, useImageMeta } from '../lib/images'
import { pinnedOffset, type BodyModel, type GhostModel, type MapModel, type MarkerModel } from '../lib/mapModel'
import type { Category, SiteConfig } from '../lib/types'
import { IconFit, IconMinus, IconPlus, MarkerShape } from './icons'
import './GalaxyMap.css'

interface GalaxyMapProps {
  model: MapModel
  site: SiteConfig
  dateLabel: string
  changeCount: number
  activeEntryId?: string
  /** True while the information panel covers the right side of the map. */
  panelOpen: boolean
  onSelect: (entryId: string) => void
}

const CHOOSER_RADIUS_PX = 22

export function GalaxyMap({ model, site, dateLabel, changeCount, activeEntryId, panelOpen, onSelect }: GalaxyMapProps) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null)
  const [t, setT] = useState<ZoomTransform>(zoomIdentity)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null)
  const [hovered, setHovered] = useState<string | null>(null)
  const [chooser, setChooser] = useState<{ x: number; y: number; items: MarkerModel[] } | null>(null)

  useEffect(() => {
    const el = wrapRef.current!
    const ro = new ResizeObserver(([entry]) =>
      setSize({ w: entry.contentRect.width, h: entry.contentRect.height }),
    )
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const svg = select(svgRef.current!)
    const behavior = d3zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.15, 14])
      .clickDistance(5)
      .on('zoom', (e: { transform: ZoomTransform }) => {
        setT(e.transform)
        setChooser(null)
      })
    svg.call(behavior)
    zoomRef.current = behavior
    return () => {
      svg.on('.zoom', null)
    }
  }, [])

  const fit = useCallback(
    (animate: boolean) => {
      const svgEl = svgRef.current
      const behavior = zoomRef.current
      if (!svgEl || !behavior || size.w === 0) return
      // On wide screens, centre the map in the part not covered by the panel.
      const inset = panelOpen && size.w > 760 ? Math.min(460, size.w * 0.45) + 24 : 0
      const w = size.w - inset
      const k = Math.min(w, size.h) / (2 * site.map.extent)
      const target = zoomIdentity.translate(w / 2, size.h / 2).scale(k)
      const sel = select(svgEl)
      if (animate) sel.transition().duration(450).call(behavior.transform, target)
      else sel.call(behavior.transform, target)
    },
    [size.w, size.h, site.map.extent, panelOpen],
  )

  const fitted = useRef(false)
  useEffect(() => {
    if (!fitted.current && size.w > 0) {
      fit(false)
      fitted.current = true
    }
  }, [size.w, fit])

  const zoomBy = (factor: number) => {
    if (!svgRef.current || !zoomRef.current) return
    select(svgRef.current).transition().duration(250).call(zoomRef.current.scaleBy, factor)
  }

  const k = t.k
  const screenOf = (m: MarkerModel) => {
    const off = pinnedOffset(m, k)
    return { x: t.x + m.x * k + off.x, y: t.y + m.y * k + off.y }
  }

  const handleMarker = (m: MarkerModel) => {
    const p = screenOf(m)
    const near = model.markers.filter((other) => {
      const q = screenOf(other)
      return Math.hypot(q.x - p.x, q.y - p.y) <= CHOOSER_RADIUS_PX
    })
    if (near.length > 1) setChooser({ x: p.x, y: p.y, items: near })
    else onSelect(m.entryId)
  }

  useEffect(() => {
    if (!chooser) return
    const close = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setChooser(null)
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [chooser])

  const bodyCount = model.bodies.length
  const background = model.bodies.filter((b) => (b.body.map.layer ?? 0) < 0)
  const foreground = model.bodies.filter((b) => (b.body.map.layer ?? 0) >= 0)
  const legend = useMemo(() => Object.entries(CATEGORY_LABELS) as [Category, string][], [])

  return (
    <div className="map" ref={wrapRef}>
      <svg
        ref={svgRef}
        className="map__svg"
        role="group"
        aria-label={`Galaxy map at ${dateLabel}`}
        onMouseMove={(e) => {
          const r = svgRef.current!.getBoundingClientRect()
          const [x, y] = t.invert([e.clientX - r.left, e.clientY - r.top])
          setCursor({ x, y })
        }}
        onMouseLeave={() => setCursor(null)}
        onClick={(e) => {
          if (e.target === svgRef.current) setChooser(null)
        }}
      >
        <g transform={t.toString()}>
          <MapGrid site={site} k={k} />
          <g className="map__bodies map__bodies--background">
            {background.map((b) => (
              <MapBody key={b.id} m={b} k={k} site={site} selected={activeEntryId === b.id} onSelect={onSelect} />
            ))}
          </g>
          <g className="map__orbits">
            {model.orbits.map((o) => (
              <circle
                key={o.id}
                className="orbit"
                cx={o.cx}
                cy={o.cy}
                r={o.r}
                strokeDasharray={`${3 / k} ${5 / k}`}
              />
            ))}
          </g>
          <g className="map__ghosts">
            {model.ghosts.map((g) => (
              <Ghost key={g.id} g={g} k={k} onSelect={onSelect} />
            ))}
          </g>
          <g className="map__bodies">
            {foreground.map((b) => (
              <MapBody
                key={b.id}
                m={b}
                k={k}
                site={site}
                selected={activeEntryId === b.id}
                onSelect={onSelect}
              />
            ))}
          </g>
          <g className="map__markers">
            {model.markers.map((m) => (
              <MapMarker
                key={m.key}
                m={m}
                k={k}
                active={activeEntryId === m.entryId}
                hovered={hovered === m.key}
                onHover={setHovered}
                onActivate={handleMarker}
              />
            ))}
          </g>
        </g>
      </svg>

      <div className="map__hud map__hud--tl" aria-hidden="true">
        <div className="hud__row">
          <span className="hud__k">State</span>
          <span className="hud__v">{dateLabel}</span>
        </div>
        <div className="hud__row">
          <span className="hud__k">Objects</span>
          <span className="hud__v">{bodyCount}</span>
          <span className="hud__k">Markers</span>
          <span className="hud__v">{model.markers.length}</span>
        </div>
        <div className="hud__row">
          <span className="hud__k hud__k--delta">&Delta; Changes this date</span>
          <span className="hud__v">{changeCount}</span>
        </div>
      </div>

      <div className="map__controls">
        <button type="button" className="icon-btn" onClick={() => zoomBy(1.6)} aria-label="Zoom in" title="Zoom in">
          <IconPlus />
        </button>
        <button type="button" className="icon-btn" onClick={() => zoomBy(1 / 1.6)} aria-label="Zoom out" title="Zoom out">
          <IconMinus />
        </button>
        <button type="button" className="icon-btn" onClick={() => fit(true)} aria-label="Reset view" title="Reset view">
          <IconFit />
        </button>
        <span className="map__zoom mono">{k.toFixed(2)}&times;</span>
      </div>

      <div className="map__hud map__hud--bl">
        <ul className="legend" aria-label="Map legend">
          {legend.map(([cat, label]) => (
            <li key={cat}>
              <svg viewBox="-12 -12 24 24" aria-hidden="true">
                <MarkerShape category={cat} size={6.5} />
              </svg>
              {label}
            </li>
          ))}
          {Object.entries(site.statuses).map(([key, s]) => (
            <li key={key}>
              <span className="legend__ring" style={{ borderColor: s.color }} />
              {s.label}
            </li>
          ))}
          <li>
            <span className="legend__ring legend__ring--changed" />
            Changed on this date
          </li>
        </ul>
        <div className="map__cursor mono" aria-hidden="true">
          {cursor ? `X ${fmtCoord(cursor.x)}  Y ${fmtCoord(-cursor.y)}` : 'X —  Y —'}
        </div>
      </div>

      {chooser && (
        <div
          className="chooser"
          style={{ left: chooser.x, top: chooser.y }}
          role="dialog"
          aria-label="Choose an entry"
        >
          <div className="chooser__title">{chooser.items.length} entries here</div>
          {chooser.items.map((m) => (
            <button
              key={m.key}
              type="button"
              className="chooser__item"
              onClick={() => {
                setChooser(null)
                onSelect(m.entryId)
              }}
            >
              <svg viewBox="-12 -12 24 24" aria-hidden="true">
                <MarkerShape category={m.category} size={6.5} />
              </svg>
              <span>
                <span className="chooser__cat">{CATEGORY_LABELS[m.category]}</span>
                {m.title}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function fmtCoord(v: number) {
  const s = Math.abs(v).toFixed(0).padStart(4, '0')
  return v < 0 ? `−${s}` : `+${s}`
}

function activateOnKey(fn: () => void) {
  return (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      fn()
    }
  }
}

/* ------------------------------------------------------------------ */

function MapGrid({ site, k }: { site: SiteConfig; k: number }) {
  const { extent, gridStep, ringStep } = site.map
  const span = Math.ceil((extent * 1.6) / gridStep) * gridStep
  const lines: number[] = []
  for (let v = -span; v <= span; v += gridStep) lines.push(v)
  const rings: number[] = []
  for (let r = ringStep; r <= extent; r += ringStep) rings.push(r)

  return (
    <g className="grid" aria-hidden="true">
      {lines.map((v) => (
        <g key={v} className={v === 0 ? 'grid__axis' : v % (gridStep * 5) === 0 ? 'grid__major' : 'grid__minor'}>
          <line x1={v} y1={-span} x2={v} y2={span} />
          <line x1={-span} y1={v} x2={span} y2={v} />
        </g>
      ))}
      {rings.map((r) => (
        <g key={r}>
          <circle className="grid__ring" r={r} />
          <g transform={`translate(0, ${-r}) scale(${1 / k})`}>
            <text className="grid__label" x={5} y={-4}>
              R{r}
            </text>
          </g>
        </g>
      ))}
    </g>
  )
}

/* ------------------------------------------------------------------ */

function MapBody({
  m,
  k,
  site,
  selected,
  onSelect,
}: {
  m: BodyModel
  k: number
  site: SiteConfig
  selected: boolean
  onSelect: (id: string) => void
}) {
  const art = m.body.map
  const statusSrc = m.status ? art.statusImages?.[m.status] : undefined
  const src = usePreviewSrc(mapArtSlot(m.id), statusSrc || art.image)
  const meta = useImageMeta(src)
  const loaded = meta.status === 'loaded'
  const size = m.size
  const { width, height } = loaded ? fitInBox(meta.ratio, size) : { width: size, height: size }
  const radius = Math.max(width, height) / 2
  const status = m.status ? site.statuses[m.status] : undefined
  const screenR = radius * k

  return (
    <g
      className={`body body--${m.body.kind}${m.changed ? ' body--changed' : ''}${selected ? ' body--selected' : ''}${art.minor ? ' body--minor' : ''}${art.tint ? ' body--tinted' : ''}${(art.layer ?? 0) < 0 ? ' body--background' : ''}`}
      style={{ transform: `translate(${m.x}px, ${m.y}px)`, ['--tint' as string]: art.tint } as CSSProperties}
    >
      <g className="body__enter">
        <g
          className="body__hit"
          role="button"
          tabIndex={0}
          aria-label={`${m.body.title}${status ? ` (${status.label})` : ''}`}
          onClick={() => onSelect(m.id)}
          onKeyDown={activateOnKey(() => onSelect(m.id))}
        >
          {loaded ? (
            <image
              href={assetUrl(src!)}
              x={-width / 2}
              y={-height / 2}
              width={width}
              height={height}
              preserveAspectRatio="xMidYMid meet"
            />
          ) : (
            <g className="body__slot">
              <circle r={size / 2} strokeDasharray={`${4 / k} ${4 / k}`} />
              <line x1={-size * 0.18} x2={size * 0.18} />
              <line y1={-size * 0.18} y2={size * 0.18} />
              {screenR > 48 && (
                <g transform={`scale(${1 / k})`}>
                  <text className="body__slot-text" y={screenR * 0.62}>
                    IMAGE SLOT
                  </text>
                </g>
              )}
            </g>
          )}
        </g>
        {status && (
          <circle className="body__status-ring" r={radius + 5 / k} style={{ stroke: status.color }} />
        )}
        {m.changed && (
          <circle
            className="body__changed-ring"
            r={radius + 11 / k}
            strokeDasharray={`${6 / k} ${5 / k}`}
          />
        )}
        <g transform={`scale(${1 / k})`} className="body__screen">
          {selected && <Brackets half={screenR + 9} />}
          <text className="body__label" y={(height / 2) * k + 17}>
            {m.body.title}
          </text>
          {status && (
            <text className="body__status" y={(height / 2) * k + 30} style={{ fill: status.color }}>
              ● {status.label}
            </text>
          )}
        </g>
      </g>
    </g>
  )
}

function Brackets({ half }: { half: number }) {
  const h = half
  const l = Math.min(10, h * 0.5)
  return (
    <path
      className="brackets"
      d={`M${-h} ${-h + l}V${-h}H${-h + l} M${h - l} ${-h}H${h}V${-h + l} M${h} ${h - l}V${h}H${h - l} M${-h + l} ${h}H${-h}V${h - l}`}
    />
  )
}

function Ghost({ g, k, onSelect }: { g: GhostModel; k: number; onSelect: (id: string) => void }) {
  const r = g.size / 2
  return (
    <g
      className="ghost"
      transform={`translate(${g.x}, ${g.y})`}
      role="button"
      tabIndex={0}
      aria-label={`${g.body.title} (removed on this date)`}
      onClick={() => onSelect(g.id)}
      onKeyDown={activateOnKey(() => onSelect(g.id))}
    >
      <circle r={r} strokeDasharray={`${2 / k} ${6 / k}`} />
      <g transform={`scale(${1 / k})`}>
        <text className="ghost__label" y={-r * k - 10}>
          REMOVED · {g.body.title}
        </text>
      </g>
    </g>
  )
}

/* ------------------------------------------------------------------ */

function MapMarker({
  m,
  k,
  active,
  hovered,
  onHover,
  onActivate,
}: {
  m: MarkerModel
  k: number
  active: boolean
  hovered: boolean
  onHover: (key: string | null) => void
  onActivate: (m: MarkerModel) => void
}) {
  const off = pinnedOffset(m, k)
  const showLabel = hovered || (active && !m.isEvent)
  const edge = m.pinnedTo ? Math.hypot(off.x, off.y) : 0
  const edgeStart = m.pinnedTo ? (m.anchorRadius * k + 3) / edge : 0
  const label = m.title.length > 46 ? `${m.title.slice(0, 44)}…` : m.title

  return (
    <g className="marker-anchor" style={{ transform: `translate(${m.x}px, ${m.y}px)` }}>
      <g transform={`scale(${1 / k})`}>
        {m.pinnedTo && (
          <line
            className={`marker__leader marker__leader--${m.category}`}
            x1={off.x * edgeStart}
            y1={off.y * edgeStart}
            x2={off.x * 0.78}
            y2={off.y * 0.78}
          />
        )}
        <g
          className={`marker marker--${m.category}${active ? ' marker--active' : ''}${m.isSelectedEvent ? ' marker--current' : ''}${m.changed ? ' marker--changed' : ''}`}
          transform={`translate(${off.x}, ${off.y})`}
          role="button"
          tabIndex={0}
          aria-label={`${CATEGORY_LABELS[m.category]}: ${m.title}`}
          onClick={(e) => {
            e.stopPropagation()
            onActivate(m)
          }}
          onKeyDown={activateOnKey(() => onActivate(m))}
          onMouseEnter={() => onHover(m.key)}
          onMouseLeave={() => onHover(null)}
          onFocus={() => onHover(m.key)}
          onBlur={() => onHover(null)}
        >
          <circle className="marker__hit" r={14} />
          {m.isSelectedEvent && <circle className="marker__pulse" r={11} />}
          {m.changed && <circle className="marker__new" r={13} />}
          <MarkerShape category={m.category} />
          {showLabel && (
            <g className="marker__label" transform="translate(16, 0)">
              <rect x={-4} y={-10} width={label.length * 6.4 + 10} height={20} rx={3} />
              <text x={2} y={4}>
                {label}
              </text>
            </g>
          )}
        </g>
      </g>
    </g>
  )
}
