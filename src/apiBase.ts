/**
 * In the Android app the web files live on the phone, so "/api/..." would point at the phone itself.
 * When VITE_API_BASE is set (the app build), every /api call is sent to that server instead.
 * On the web it is empty and nothing changes.
 */
const BASE = (import.meta.env.VITE_API_BASE ?? '').replace(/\/+$/, '')

if (BASE) {
  const original = window.fetch.bind(window)
  window.fetch = (input, init) => {
    if (typeof input === 'string' && input.startsWith('/api/')) return original(BASE + input, init)
    if (input instanceof Request) {
      const u = new URL(input.url)
      if (u.origin === location.origin && u.pathname.startsWith('/api/')) return original(new Request(BASE + u.pathname + u.search, input), init)
    }
    return original(input, init)
  }
}

/** The address pictures, models and API calls should use for server files (empty on the web). */
export const apiBase = BASE
