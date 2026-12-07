/* Small stroke icons for interface controls. */
const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
}

export const IconFirst = () => (
  <svg {...base}>
    <path d="M6 5v14M18 6l-8 6 8 6V6z" />
  </svg>
)
export const IconLast = () => (
  <svg {...base}>
    <path d="M18 5v14M6 6l8 6-8 6V6z" />
  </svg>
)
export const IconPrev = () => (
  <svg {...base}>
    <path d="M15 6l-6 6 6 6" />
  </svg>
)
export const IconNext = () => (
  <svg {...base}>
    <path d="M9 6l6 6-6 6" />
  </svg>
)
export const IconPlay = () => (
  <svg {...base}>
    <path d="M7 5l12 7-12 7V5z" />
  </svg>
)
export const IconPause = () => (
  <svg {...base}>
    <path d="M8 5v14M16 5v14" />
  </svg>
)
export const IconList = () => (
  <svg {...base}>
    <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />
  </svg>
)
export const IconClose = () => (
  <svg {...base}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
)
export const IconPlus = () => (
  <svg {...base}>
    <path d="M12 5v14M5 12h14" />
  </svg>
)
export const IconMinus = () => (
  <svg {...base}>
    <path d="M5 12h14" />
  </svg>
)
export const IconFit = () => (
  <svg {...base}>
    <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
    <circle cx="12" cy="12" r="2.5" />
  </svg>
)
export const IconSearch = () => (
  <svg {...base}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M20 20l-4-4" />
  </svg>
)
export const IconExternal = () => (
  <svg {...base}>
    <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5" />
  </svg>
)

/** Marker shape per category: shape and colour both identify the category. */
export function MarkerShape({ category, size = 8 }: { category: string; size?: number }) {
  const s = size
  switch (category) {
    case 'event':
      return <path className="mk mk--event" d={`M0 ${-s * 1.2}L${s * 1.2} 0L0 ${s * 1.2}L${-s * 1.2} 0Z`} />
    case 'location':
      return (
        <g className="mk mk--location">
          <circle r={s} />
          <circle r={s * 0.32} className="mk__dot" />
        </g>
      )
    case 'character':
      return <circle className="mk mk--character" r={s} />
    case 'log':
      return <rect className="mk mk--log" x={-s * 0.85} y={-s} width={s * 1.7} height={s * 2} rx={1.5} />
    default:
      return <path className="mk mk--project" d={`M0 ${-s * 1.15}L${s * 1.1} ${s * 0.8}L${-s * 1.1} ${s * 0.8}Z`} />
  }
}
