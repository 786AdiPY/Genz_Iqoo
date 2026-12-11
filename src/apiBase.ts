// In the Android app, send /api calls to VITE_API_BASE (empty on the web).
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

export const apiBase = BASE
