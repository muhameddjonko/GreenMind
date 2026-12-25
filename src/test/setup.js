import '@testing-library/jest-dom/vitest'
import { afterEach, vi } from 'vitest'
import { cleanup } from '@testing-library/react'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  localStorage.clear()
})

// Minimal fetch mock: routes maps "METHOD /path" to [status, body]
export function mockFetch(routes) {
  const calls = []
  globalThis.fetch = vi.fn(async (url, opts = {}) => {
    const path = url.replace(/^\/api/, '').split('?')[0]
    const key = `${opts.method || 'GET'} ${path}`
    calls.push({ key, opts })
    const [status, body] = routes[key] || [404, { error: 'Not found', code: 'not_found' }]
    return { ok: status < 400, status, json: async () => body }
  })
  return calls
}
