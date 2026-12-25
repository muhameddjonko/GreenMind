import { errorText, getLang } from '../i18n'

const BASE = import.meta.env.VITE_API_URL || '/api'

export class ApiError extends Error {
  constructor(status, message, code) {
    super(message)
    this.status = status
    this.code = code
  }
}

let onUnauthorized = () => {}
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn }

// The session lives in an httpOnly cookie set by the server, so there is no token in JavaScript.
export async function request(method, path, body) {
  let res
  try {
    res = await fetch(BASE + path, {
      method,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'Accept-Language': getLang() },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    const e = new ApiError(0, '', 'network')
    e.message = errorText(e)
    throw e
  }
  if (res.status === 204) return null
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    if (res.status === 401 && path !== '/auth/me' && path !== '/auth/login') onUnauthorized()
    const e = new ApiError(res.status, data.error || `Request failed (${res.status})`, data.code)
    e.message = errorText(e) // translated when the code is known
    throw e
  }
  return data
}

const qs = (params = {}) => {
  const s = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== '' && v !== null)).toString()
  return s ? `?${s}` : ''
}

export const api = {
  get: (p, params) => request('GET', p + qs(params)),
  post: (p, b) => request('POST', p, b ?? {}),
  patch: (p, b) => request('PATCH', p, b ?? {}),
  del: (p, b) => request('DELETE', p, b),
}
