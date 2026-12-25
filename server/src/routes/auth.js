import { Router } from 'express'
import bcrypt from 'bcryptjs'
import db, { parseJson } from '../db.js'
import { HttpError, setSessionCookie, clearSessionCookie, requireAuth, v } from '../util.js'

const router = Router()
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const COLORS = ['#2e7d2e', '#7a5f42', '#4a9a4a', '#9c8262', '#194519', '#b69b6b']

export function publicUser(u) {
  if (!u) return null
  const { password_hash, ...rest } = u
  return rest
}

export function userWithProfile(id) {
  const u = publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id))
  if (u?.role === 'therapist' && u.therapist_id) {
    const t = db.prepare('SELECT * FROM therapists WHERE id = ?').get(u.therapist_id)
    u.therapist = t && { ...parseJson(t, 'languages', 'modes', 'insurance'), accepting: !!t.accepting }
  }
  return u
}

// ---------- attempt limits stored in SQLite, so they survive a server restart ----------
const WINDOW = 15 * 60_000
export function hit(key, max, windowMs = WINDOW) {
  const now = Date.now()
  const row = db.prepare('SELECT * FROM auth_attempts WHERE key = ?').get(key)
  if (!row || row.reset_at < now) {
    db.prepare('INSERT OR REPLACE INTO auth_attempts (key, count, reset_at) VALUES (?, 1, ?)').run(key, now + windowMs)
    return
  }
  if (row.count >= max) {
    const mins = Math.ceil((row.reset_at - now) / 60_000)
    throw new HttpError(429, `Too many attempts. Please try again in ${mins} minute${mins === 1 ? '' : 's'}.`, 'too_many_attempts')
  }
  db.prepare('UPDATE auth_attempts SET count = count + 1 WHERE key = ?').run(key)
}
const isLocked = (key, max) => {
  const row = db.prepare('SELECT * FROM auth_attempts WHERE key = ?').get(key)
  return row && row.reset_at >= Date.now() && row.count >= max
}
const clear = (key) => db.prepare('DELETE FROM auth_attempts WHERE key = ?').run(key)
// occasional cleanup of expired rows
setInterval(() => db.prepare('DELETE FROM auth_attempts WHERE reset_at < ?').run(Date.now()), 60 * 60_000).unref()

router.post('/register', (req, res) => {
  hit(`register:${req.ip}`, 10, 60 * 60_000)
  const name = v.str(req.body.name, 'Name', { required: true, min: 1, max: 60 })
  const email = v.str(req.body.email, 'Email', { required: true, max: 120 })?.toLowerCase()
  const password = typeof req.body.password === 'string' ? req.body.password : ''
  const role = req.body.role === 'therapist' ? 'therapist' : 'user'
  const language = req.body.language === 'bs' ? 'bs' : 'en'
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Please enter a valid email', 'invalid_email')
  if (password.length < 8) throw new HttpError(400, 'Password must be at least 8 characters', 'password_short')
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) throw new HttpError(409, 'An account with this email already exists', 'email_taken')

  // Therapists describe their practice at sign-up; it becomes a public listing.
  let listing
  if (role === 'therapist') {
    const p = req.body.practice || {}
    listing = {
      name,
      title: v.str(p.title, 'Professional title', { required: true, max: 80 }),
      specialty: v.str(p.specialty, 'Specialty', { required: true, max: 60 }),
      location: v.str(p.location, 'Location', { required: true, max: 60 }),
      price: v.int(p.price, 'Price', { min: 0, max: 1000, required: true }),
      languages: JSON.stringify(v.strList(p.languages, 'Languages', { maxItems: 6 })?.map(cap) || ['Bosnian']),
      modes: JSON.stringify((p.modes || ['online']).filter((m) => ['online', 'in-person'].includes(m))),
      bio: v.str(p.bio, 'Bio', { max: 600 }) || '',
    }
  }

  const color = COLORS[Math.floor(Math.random() * COLORS.length)]
  const hash = bcrypt.hashSync(password, 10)
  const userId = db.transaction(() => {
    let therapistId = null
    if (listing) {
      therapistId = Number(db.prepare(`INSERT INTO therapists (name, title, specialty, location, languages, modes, price, insurance, bio, accepting, source)
        VALUES (@name, @title, @specialty, @location, @languages, @modes, @price, '[]', @bio, 1, 'registered')`).run(listing).lastInsertRowid)
    }
    const id = Number(db.prepare('INSERT INTO users (name, email, password_hash, avatar_color, role, therapist_id, language) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(name, email, hash, color, role, therapistId, language).lastInsertRowid)
    if (role === 'user') {
      const g = db.prepare('INSERT INTO goals (user_id, title, icon, target_per_week) VALUES (?, ?, ?, ?)')
      const bs = language === 'bs'
      g.run(id, bs ? 'Pisanje dnevnika' : 'Journal', '📓', 4)
      g.run(id, bs ? 'Kretanje' : 'Move my body', '🚶', 3)
      g.run(id, bs ? 'Spavati 7+ sati' : 'Sleep 7+ hours', '😴', 5)
    }
    return id
  })()

  const user = userWithProfile(userId)
  setSessionCookie(res, user)
  res.status(201).json({ user })
})

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)

router.post('/login', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase()
  const password = String(req.body.password || '')
  hit(`login-ip:${req.ip}`, 40) // all attempts from one address
  if (isLocked(`login:${email}`, 8)) hit(`login:${email}`, 8) // throws with the wait time
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email)
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    hit(`login:${email}`, 8) // failed attempts per account
    throw new HttpError(401, 'Email or password is incorrect', 'invalid_credentials')
  }
  clear(`login:${email}`)
  setSessionCookie(res, user)
  res.json({ user: userWithProfile(user.id) })
})

router.post('/logout', (_req, res) => {
  clearSessionCookie(res)
  res.status(204).end()
})

router.get('/me', requireAuth, (req, res) => {
  const user = userWithProfile(req.userId)
  if (!user) throw new HttpError(401, 'Account not found', 'not_signed_in')
  res.json({ user })
})

export default router
