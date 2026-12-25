import { Router } from 'express'
import db, { parseJson } from '../db.js'
import { HttpError, v, todayStr, requireAuth, requireRole } from '../util.js'
import { encrypt, decrypt } from '../crypto.js'

const router = Router()
const SLOTS = ['09:00', '10:00', '11:00', '13:00', '14:00', '15:00', '16:00', '17:00']

// A listing is bookable only when a therapist account is linked to it, so every request reaches a real inbox.
const LISTING_SQL = `SELECT t.*, EXISTS (SELECT 1 FROM users u WHERE u.therapist_id = t.id AND u.role = 'therapist') AS has_account
  FROM therapists t WHERE t.source != 'removed'`
const t = (r) => r && { ...parseJson(r, 'languages', 'modes', 'insurance'), accepting: !!r.accepting, has_account: !!r.has_account }

const apptOut = (a) => a && { ...a, note: decrypt(a.note) || '', response_note: decrypt(a.response_note) || '' }

// ---------- public: browse & filter ----------
router.get('/therapists', (req, res) => {
  const where = []
  const p = {}
  if (req.query.q) { where.push('(name LIKE @q OR specialty LIKE @q OR bio LIKE @q)'); p.q = `%${String(req.query.q).slice(0, 80)}%` }
  if (req.query.location) { where.push('location = @loc'); p.loc = req.query.location }
  if (req.query.specialty) { where.push('specialty = @spec'); p.spec = req.query.specialty }
  if (req.query.insurance) { where.push('insurance LIKE @ins'); p.ins = `%"${req.query.insurance}"%` }
  if (req.query.language) { where.push('languages LIKE @lang'); p.lang = `%"${req.query.language}"%` }
  if (req.query.mode) { where.push('modes LIKE @mode'); p.mode = `%"${req.query.mode}"%` }
  if (req.query.maxPrice) { where.push('price <= @mp'); p.mp = Number(req.query.maxPrice) }
  if (req.query.accepting === 'true') where.push('accepting = 1 AND has_account = 1')
  const sort = { rating: 'rating DESC', price: 'price ASC', reviews: 'review_count DESC' }[req.query.sort] || 'has_account DESC, accepting DESC, rating DESC'
  const items = db.prepare(`SELECT * FROM (${LISTING_SQL}) ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY ${sort}`).all(p).map(t)

  const all = db.prepare(LISTING_SQL).all().map(t)
  const uniq = (f) => [...new Set(all.flatMap(f))].sort()
  res.json({
    items,
    filters: {
      locations: uniq((x) => [x.location]),
      specialties: uniq((x) => [x.specialty]),
      insurance: uniq((x) => x.insurance),
      languages: uniq((x) => x.languages),
    },
  })
})

function getListing(id) {
  const th = t(db.prepare(`SELECT * FROM (${LISTING_SQL}) WHERE id = ?`).get(id))
  if (!th) throw new HttpError(404, 'Therapist not found', 'not_found')
  return th
}

router.get('/therapists/:id', (req, res) => res.json(getListing(req.params.id)))

router.get('/therapists/:id/availability', (req, res) => {
  const date = v.date(req.query.date, 'date', { required: true })
  const th = getListing(req.params.id)
  const day = new Date(date + 'T00:00:00Z').getUTCDay()
  if (day === 0 || day === 6 || !th.accepting || !th.has_account) return res.json({ date, slots: [] })
  const taken = new Set(db.prepare(`SELECT time FROM appointments WHERE therapist_id = ? AND date = ? AND status NOT IN ('cancelled','declined')`)
    .all(th.id, date).map((r) => r.time))
  res.json({ date, slots: SLOTS.map((time) => ({ time, available: !taken.has(time) })) })
})

// ---------- clients: request / view / cancel ----------
router.get('/appointments', requireAuth, (req, res) => {
  const rows = db.prepare(`SELECT a.*, t.name therapist_name, t.title therapist_title, t.location therapist_location
      FROM appointments a JOIN therapists t ON t.id = a.therapist_id
      WHERE a.user_id = ? ORDER BY a.date DESC, a.time DESC`).all(req.userId)
  res.json(rows.map(apptOut))
})

router.post('/appointments', requireAuth, (req, res) => {
  if (req.userRole === 'therapist') throw new HttpError(403, 'Therapist accounts cannot book sessions', 'therapist_cannot_book')
  const therapistId = v.int(req.body.therapist_id, 'Therapist', { min: 1, required: true })
  const date = v.date(req.body.date, 'Date', { required: true })
  const time = v.time(req.body.time, 'Time')
  const mode = req.body.mode === 'in-person' ? 'in-person' : 'online'
  const note = v.str(req.body.note, 'Note', { max: 500 }) || ''

  const th = getListing(therapistId)
  if (!th.has_account) throw new HttpError(400, 'This is a sample listing and cannot be booked', 'not_bookable')
  if (!th.accepting) throw new HttpError(400, `${th.name} is not accepting new clients right now`, 'not_accepting')
  if (!th.modes.includes(mode)) throw new HttpError(400, `${th.name} does not offer ${mode} sessions`)
  if (date < (v.date(req.body.today, 'today') || todayStr())) throw new HttpError(400, 'Please pick a future date', 'past_date')
  if (!SLOTS.includes(time)) throw new HttpError(400, 'That time is not a bookable slot')
  const day = new Date(date + 'T00:00:00Z').getUTCDay()
  if (day === 0 || day === 6) throw new HttpError(400, 'Sessions are available Monday to Friday', 'weekend')

  try {
    const { lastInsertRowid } = db
      .prepare('INSERT INTO appointments (user_id, therapist_id, date, time, mode, note) VALUES (?, ?, ?, ?, ?, ?)')
      .run(req.userId, therapistId, date, time, mode, encrypt(note))
    res.status(201).json(apptOut(db.prepare('SELECT * FROM appointments WHERE id = ?').get(lastInsertRowid)))
  } catch (e) {
    if (/UNIQUE constraint/i.test(e.message)) throw new HttpError(409, 'That slot was just taken, please pick another', 'slot_taken')
    throw e
  }
})

router.patch('/appointments/:id/cancel', requireAuth, (req, res) => {
  const r = db.prepare(`UPDATE appointments SET status = 'cancelled' WHERE id = ? AND user_id = ? AND status IN ('requested','confirmed')`)
    .run(req.params.id, req.userId)
  if (!r.changes) throw new HttpError(404, 'Appointment not found or already closed', 'not_found')
  res.json(apptOut(db.prepare('SELECT * FROM appointments WHERE id = ?').get(req.params.id)))
})

// ---------- therapists: inbox & listing ----------
const therapist = Router()
therapist.use(requireAuth, requireRole('therapist'))

function myListingId(userId) {
  const id = db.prepare('SELECT therapist_id FROM users WHERE id = ?').get(userId)?.therapist_id
  if (!id) throw new HttpError(400, 'No listing is linked to this account')
  return id
}

// Therapists see the client's name, the time and the note they wrote. Never journal entries or moods.
therapist.get('/requests', (req, res) => {
  const rows = db.prepare(`SELECT a.*, u.name client_name FROM appointments a JOIN users u ON u.id = a.user_id
      WHERE a.therapist_id = ? ORDER BY CASE a.status WHEN 'requested' THEN 0 WHEN 'confirmed' THEN 1 ELSE 2 END, a.date, a.time`)
    .all(myListingId(req.userId))
  res.json(rows.map(apptOut))
})

const TRANSITIONS = { requested: ['confirmed', 'declined'], confirmed: ['completed', 'declined'] }

therapist.patch('/requests/:id', (req, res) => {
  const a = db.prepare('SELECT * FROM appointments WHERE id = ? AND therapist_id = ?').get(req.params.id, myListingId(req.userId))
  if (!a) throw new HttpError(404, 'Request not found', 'not_found')
  const status = String(req.body.status || '')
  if (!(TRANSITIONS[a.status] || []).includes(status)) throw new HttpError(400, `A ${a.status} session can't be marked ${status}`, 'bad_transition')
  const note = v.str(req.body.response_note, 'Message', { max: 500 })
  db.prepare('UPDATE appointments SET status = ?, response_note = ? WHERE id = ?')
    .run(status, note !== undefined ? encrypt(note) : a.response_note, a.id)
  const row = db.prepare('SELECT a.*, u.name client_name FROM appointments a JOIN users u ON u.id = a.user_id WHERE a.id = ?').get(a.id)
  res.json(apptOut(row))
})

therapist.patch('/listing', (req, res) => {
  const id = myListingId(req.userId)
  const cur = t(db.prepare(`SELECT * FROM (${LISTING_SQL}) WHERE id = ?`).get(id))
  const b = req.body
  const modes = Array.isArray(b.modes) ? b.modes.filter((m) => ['online', 'in-person'].includes(m)) : cur.modes
  if (!modes.length) throw new HttpError(400, 'Offer at least one session type')
  const next = {
    id,
    title: v.str(b.title, 'Title', { min: 1, max: 80 }) ?? cur.title,
    specialty: v.str(b.specialty, 'Specialty', { min: 1, max: 60 }) ?? cur.specialty,
    location: v.str(b.location, 'Location', { min: 1, max: 60 }) ?? cur.location,
    price: v.int(b.price, 'Price', { min: 0, max: 1000 }) ?? cur.price,
    bio: b.bio === '' ? '' : v.str(b.bio, 'Bio', { max: 600 }) ?? cur.bio,
    languages: JSON.stringify(Array.isArray(b.languages) ? b.languages.map((x) => String(x).trim()).filter(Boolean).slice(0, 6) : cur.languages),
    insurance: JSON.stringify(Array.isArray(b.insurance) ? b.insurance.map((x) => String(x).trim()).filter(Boolean).slice(0, 6) : cur.insurance),
    modes: JSON.stringify(modes),
    accepting: b.accepting === undefined ? (cur.accepting ? 1 : 0) : b.accepting ? 1 : 0,
  }
  db.prepare(`UPDATE therapists SET title=@title, specialty=@specialty, location=@location, price=@price, bio=@bio,
      languages=@languages, insurance=@insurance, modes=@modes, accepting=@accepting WHERE id=@id`).run(next)
  res.json(getListing(id))
})

router.use('/therapist', therapist)

export default router
