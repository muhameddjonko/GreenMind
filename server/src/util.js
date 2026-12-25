import jwt from 'jsonwebtoken'

export const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-change-me'
if (!process.env.JWT_SECRET && process.env.NODE_ENV === 'production') {
  console.warn('[greenmind] WARNING: JWT_SECRET is not set. Set it in server/.env before deploying.')
}

export class HttpError extends Error {
  /** code: short machine-readable id the web app uses to show a translated message */
  constructor(status, message, code) {
    super(message)
    this.status = status
    this.code = code
  }
}

export const COOKIE_NAME = 'gm_session'
const WEEK = 7 * 24 * 60 * 60 * 1000

export function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role || 'user' }, JWT_SECRET, { expiresIn: '7d' })
}

/** Sets the session as an httpOnly cookie: page scripts can't read it, so an XSS bug can't steal it. */
export function setSessionCookie(res, user) {
  res.cookie(COOKIE_NAME, signToken(user), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.COOKIE_SAMESITE || 'lax',
    maxAge: WEEK,
    path: '/',
  })
}
export function clearSessionCookie(res) {
  res.clearCookie(COOKIE_NAME, { path: '/', httpOnly: true, sameSite: process.env.COOKIE_SAMESITE || 'lax', secure: process.env.NODE_ENV === 'production' })
}

function readCookie(req, name) {
  for (const part of (req.headers.cookie || '').split(';')) {
    const [k, ...v] = part.trim().split('=')
    if (k === name) return decodeURIComponent(v.join('='))
  }
  return null
}

export function requireAuth(req, _res, next) {
  // Cookie for the web app; Bearer header still accepted for scripts / API clients.
  const header = req.headers.authorization || ''
  const token = readCookie(req, COOKIE_NAME) || (header.startsWith('Bearer ') ? header.slice(7) : null)
  if (!token) throw new HttpError(401, 'Not signed in', 'not_signed_in')
  try {
    const payload = jwt.verify(token, JWT_SECRET)
    req.userId = Number(payload.sub)
    req.userRole = payload.role || 'user'
    next()
  } catch {
    throw new HttpError(401, 'Session expired, please sign in again', 'session_expired')
  }
}

export const requireRole = (role) => (req, _res, next) => {
  if (req.userRole !== role) throw new HttpError(403, 'This page is only for ' + role + ' accounts')
  next()
}

// ---- tiny validation helpers ----
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/

export const v = {
  str(val, name, { min = 0, max = 10000, required = false } = {}) {
    if (val === undefined || val === null || val === '') {
      if (required) throw new HttpError(400, `${name} is required`)
      return undefined
    }
    if (typeof val !== 'string') throw new HttpError(400, `${name} must be text`)
    const s = val.trim()
    if (s.length < min) throw new HttpError(400, `${name} must be at least ${min} characters`)
    if (s.length > max) throw new HttpError(400, `${name} must be at most ${max} characters`)
    return s
  },
  int(val, name, { min, max, required = false } = {}) {
    if (val === undefined || val === null || val === '') {
      if (required) throw new HttpError(400, `${name} is required`)
      return undefined
    }
    const n = Number(val)
    if (!Number.isInteger(n) || (min !== undefined && n < min) || (max !== undefined && n > max))
      throw new HttpError(400, `${name} must be a whole number between ${min} and ${max}`)
    return n
  },
  num(val, name, { min, max } = {}) {
    if (val === undefined || val === null || val === '') return undefined
    const n = Number(val)
    if (!Number.isFinite(n) || n < min || n > max) throw new HttpError(400, `${name} must be between ${min} and ${max}`)
    return n
  },
  date(val, name, { required = false } = {}) {
    if (!val) {
      if (required) throw new HttpError(400, `${name} is required`)
      return undefined
    }
    if (!DATE_RE.test(val) || isNaN(Date.parse(val))) throw new HttpError(400, `${name} must be YYYY-MM-DD`)
    return val
  },
  time(val, name) {
    if (!TIME_RE.test(val || '')) throw new HttpError(400, `${name} must be HH:MM`)
    return val
  },
  strList(val, name, { maxItems = 12, maxLen = 30 } = {}) {
    if (val === undefined || val === null) return undefined
    if (!Array.isArray(val)) throw new HttpError(400, `${name} must be a list`)
    const out = [...new Set(val.map((x) => String(x).trim().toLowerCase()).filter(Boolean))]
    if (out.length > maxItems) throw new HttpError(400, `${name}: at most ${maxItems} items`)
    if (out.some((x) => x.length > maxLen)) throw new HttpError(400, `${name}: items must be under ${maxLen} characters`)
    return out
  },
}

// ---- dates (YYYY-MM-DD strings, timezone-free) ----
export function todayStr() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export function addDays(dateStr, n) {
  const d = new Date(dateStr + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
export function weekday(dateStr) {
  return new Date(dateStr + 'T00:00:00Z').getUTCDay()
}
