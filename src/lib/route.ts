import { useCallback, useSyncExternalStore } from 'react'

/**
 * Hash-based routes, so every URL works on static hosting:
 *   #/map?event=sample-evt-003&entry=planet-a
 * `event` selects the historical moment; `entry` opens the information panel.
 */
export type View = 'map' | 'timeline' | 'database' | 'projects' | 'about'
const VIEWS: View[] = ['map', 'timeline', 'database', 'projects', 'about']

export interface RouteParams {
  event?: string
  entry?: string
}

export interface Route {
  view: View
  params: RouteParams
}

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#\/?/, '')
  const [path, query = ''] = raw.split('?')
  const view = (VIEWS as string[]).includes(path) ? (path as View) : 'map'
  const search = new URLSearchParams(query)
  return {
    view,
    params: {
      event: search.get('event') ?? undefined,
      entry: search.get('entry') ?? undefined,
    },
  }
}

export function buildHash(route: Route): string {
  const search = new URLSearchParams()
  if (route.params.event) search.set('event', route.params.event)
  if (route.params.entry) search.set('entry', route.params.entry)
  const query = search.toString()
  return `#/${route.view}${query ? `?${query}` : ''}`
}

const listeners = new Set<() => void>()
const notify = () => listeners.forEach((fn) => fn())
if (typeof window !== 'undefined') window.addEventListener('hashchange', notify)

export function useRoute(): [Route, (next: Route, options?: { replace?: boolean }) => void] {
  const hash = useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    () => window.location.hash,
  )
  const navigate = useCallback((next: Route, options?: { replace?: boolean }) => {
    const target = buildHash(next)
    if (target === window.location.hash) return
    if (options?.replace) {
      window.history.replaceState(null, '', target)
      notify()
    } else {
      window.location.hash = target
    }
  }, [])
  return [parseHash(hash), navigate]
}
