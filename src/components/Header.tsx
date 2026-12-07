import type { Route, View } from '../lib/route'
import { buildHash } from '../lib/route'
import { assetUrl } from '../lib/images'
import type { CalendarConfig, FictionalDate, SiteConfig } from '../lib/types'
import './Header.css'

const NAV: { view: View; label: string }[] = [
  { view: 'map', label: 'Galaxy Map' },
  { view: 'timeline', label: 'Timeline' },
  { view: 'database', label: 'Database' },
  { view: 'projects', label: 'Projects' },
  { view: 'about', label: 'About' },
]

interface HeaderProps {
  site: SiteConfig
  calendar: CalendarConfig
  date: FictionalDate
  route: Route
}

export function Header({ site, calendar, date, route }: HeaderProps) {
  const monthName = calendar.months[date.month - 1]?.name
  return (
    <header className="hdr">
      <a className="hdr__brand" href={buildHash({ view: 'map', params: { event: route.params.event } })}>
        {site.logo ? (
          <img className="hdr__logo" src={assetUrl(site.logo)} alt={site.title} />
        ) : (
          <>
            <span className="hdr__mark" aria-hidden="true">⬡</span>
            <span className="hdr__title">
              Hex Mirror <b>Atlas</b>
            </span>
          </>
        )}
      </a>

      <nav className="hdr__nav" aria-label="Main">
        {NAV.map((item) => (
          <a
            key={item.view}
            href={buildHash({ view: item.view, params: { event: route.params.event } })}
            aria-current={route.view === item.view ? 'page' : undefined}
          >
            {item.label}
          </a>
        ))}
      </nav>

      <div className="hdr__right">
        {site.sampleData && (
          <span className="badge badge--sample" title="The atlas currently shows temporary test data, not official lore.">
            Sample data
          </span>
        )}
        <div className="hdr__date mono" aria-label={`Selected date: ${calendar.labels.year} ${date.year}, ${calendar.labels.month} ${monthName ?? date.month}, ${calendar.labels.day} ${date.day}`}>
          <DateCell label={calendar.labels.year} value={String(date.year)} />
          <span className="hdr__sep">/</span>
          <DateCell label={calendar.labels.month} value={monthName ?? String(date.month).padStart(2, '0')} />
          <span className="hdr__sep">/</span>
          <DateCell label={calendar.labels.day} value={String(date.day).padStart(2, '0')} />
        </div>
      </div>
    </header>
  )
}

function DateCell({ label, value }: { label: string; value: string }) {
  return (
    <span className="hdr__cell" aria-hidden="true">
      <span className="hdr__cell-label">{label}</span>
      <span className="hdr__cell-value">{value}</span>
    </span>
  )
}
