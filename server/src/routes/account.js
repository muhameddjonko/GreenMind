import { Router } from 'express'
import bcrypt from 'bcryptjs'
import db, { parseJson } from '../db.js'
import { HttpError, v } from '../util.js'
import { publicUser, userWithProfile } from './auth.js'
import { entryOut } from './entries.js'
import { decrypt } from '../crypto.js'

const router = Router()

router.patch('/', (req, res) => {
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId)
  const color = req.body.avatar_color
  if (color !== undefined && !/^#[0-9a-fA-F]{6}$/.test(color)) throw new HttpError(400, 'Invalid color')
  const next = {
    id: u.id,
    name: v.str(req.body.name, 'Name', { min: 1, max: 60 }) ?? u.name,
    bio: req.body.bio === '' ? '' : v.str(req.body.bio, 'Bio', { max: 500 }) ?? u.bio,
    avatar_color: color ?? u.avatar_color,
    weekly_goal: v.int(req.body.weekly_goal, 'Weekly goal', { min: 1, max: 7 }) ?? u.weekly_goal,
    language: ['en', 'bs'].includes(req.body.language) ? req.body.language : u.language,
  }
  db.prepare('UPDATE users SET name=@name, bio=@bio, avatar_color=@avatar_color, weekly_goal=@weekly_goal, language=@language WHERE id=@id').run(next)
  res.json({ user: userWithProfile(u.id) })
})

router.post('/password', (req, res) => {
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId)
  if (!bcrypt.compareSync(String(req.body.current || ''), u.password_hash)) throw new HttpError(400, 'Current password is incorrect')
  const next = String(req.body.next || '')
  if (next.length < 8) throw new HttpError(400, 'New password must be at least 8 characters')
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(bcrypt.hashSync(next, 10), u.id)
  res.json({ ok: true })
})

// Download everything we store about the user
router.get('/export', (req, res) => {
  const uid = req.userId
  const data = {
    exported_at: new Date().toISOString(),
    user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(uid)),
    entries: db.prepare('SELECT * FROM entries WHERE user_id = ? ORDER BY entry_date').all(uid).map(entryOut),
    mood_logs: db.prepare('SELECT * FROM mood_logs WHERE user_id = ? ORDER BY log_date').all(uid).map((r) => ({ ...parseJson(r, 'emotions'), note: decrypt(r.note) })),
    toolbox_sessions: db.prepare('SELECT * FROM toolbox_sessions WHERE user_id = ?').all(uid),
    goals: db.prepare('SELECT * FROM goals WHERE user_id = ?').all(uid).map((g) => ({
      ...g, checkins: db.prepare('SELECT date FROM goal_checkins WHERE goal_id = ?').all(g.id).map((r) => r.date),
    })),
    appointments: db.prepare('SELECT * FROM appointments WHERE user_id = ?').all(uid).map((a) => ({ ...a, note: decrypt(a.note), response_note: decrypt(a.response_note) })),
  }
  res.setHeader('Content-Disposition', 'attachment; filename="greenmind-export.json"')
  res.json(data)
})

router.delete('/', (req, res) => {
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId)
  if (!bcrypt.compareSync(String(req.body?.password || ''), u.password_hash)) throw new HttpError(400, 'Password is incorrect')
  db.transaction(() => {
    // A therapist's public listing is hidden (past appointments still reference it)
    if (u.therapist_id) db.prepare("UPDATE therapists SET accepting = 0, source = 'removed' WHERE id = ?").run(u.therapist_id)
    db.prepare('DELETE FROM users WHERE id = ?').run(u.id) // cascades to all user data
  })()
  res.clearCookie('gm_session', { path: '/' })
  res.status(204).end()
})

export default router
