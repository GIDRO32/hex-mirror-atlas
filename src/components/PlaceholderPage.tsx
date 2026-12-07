import type { ReactNode } from 'react'
import { buildHash, type Route } from '../lib/route'
import './PlaceholderPage.css'

export function PlaceholderPage({ title, route, children }: { title: string; route: Route; children: ReactNode }) {
  return (
    <main className="page">
      <div className="page__inner">
        <h1>{title}</h1>
        {children}
        <a className="page__back" href={buildHash({ view: 'map', params: { event: route.params.event } })}>
          ← Back to the galaxy map
        </a>
      </div>
    </main>
  )
}
