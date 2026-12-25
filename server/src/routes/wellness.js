// Mood check-ins, prompts, coping toolbox sessions and habit goals.
import { Router } from 'express'
import db, { parseJson } from '../db.js'
import { HttpError, v, todayStr, addDays } from '../util.js'
import { encrypt, decrypt } from '../crypto.js'

const moodOut = (r) => r && { ...parseJson(r, 'emotions'), note: decrypt(r.note) || '' }

const router = Router()

// ---------- Mood check-ins ----------
router.get('/moods', (req, res) => {
  const days = Math.min(365, Number(req.query.days) || 30)
  const today = v.date(req.query.today, 'today') || todayStr()
  const rows = db
    .prepare('SELECT * FROM mood_logs WHERE user_id = ? AND log_date >= ? ORDER BY log_date DESC, created_at DESC')
    .all(req.userId, addDays(today, -(days - 1)))
  res.json(rows.map(moodOut))
})

router.post('/moods', (req, res) => {
  const b = req.body
  const data = {
    user_id: req.userId,
    mood: v.int(b.mood, 'Mood', { min: 1, max: 5, required: true }),
    energy: v.int(b.energy, 'Energy', { min: 1, max: 5 }) ?? null,
    sleep_hours: v.num(b.sleep_hours, 'Sleep', { min: 0, max: 24 }) ?? null,
    emotions: JSON.stringify(v.strList(b.emotions, 'Emotions') || []),
    note: encrypt(v.str(b.note, 'Note', { max: 500 }) || ''),
    log_date: v.date(b.log_date, 'Date') || todayStr(),
  }
  const { lastInsertRowid } = db.prepare(`INSERT INTO mood_logs (user_id, mood, energy, sleep_hours, emotions, note, log_date)
    VALUES (@user_id, @mood, @energy, @sleep_hours, @emotions, @note, @log_date)`).run(data)
  res.status(201).json(moodOut(db.prepare('SELECT * FROM mood_logs WHERE id = ?').get(lastInsertRowid)))
})

router.delete('/moods/:id', (req, res) => {
  const r = db.prepare('DELETE FROM mood_logs WHERE id = ? AND user_id = ?').run(req.params.id, req.userId)
  if (!r.changes) throw new HttpError(404, 'Check-in not found')
  res.status(204).end()
})

// ---------- Prompts ----------
router.get('/prompts', (req, res) => {
  const cat = req.query.category
  const rows = cat
    ? db.prepare('SELECT * FROM prompts WHERE category = ? ORDER BY id').all(cat)
    : db.prepare('SELECT * FROM prompts ORDER BY category, id').all()
  res.json(rows)
})

// Prompt of the day: picks a category from the user's recent mood, stable for the day.
router.get('/prompts/daily', (req, res) => {
  const today = v.date(req.query.today, 'today') || todayStr()
  const recent = db.prepare(`SELECT AVG(mood) m FROM (
      SELECT mood FROM mood_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 3)`).get(req.userId).m
  const recentEmotions = db.prepare(`SELECT emotions FROM entries WHERE user_id = ? ORDER BY created_at DESC LIMIT 3`)
    .all(req.userId).flatMap((r) => JSON.parse(r.emotions))

  let category = 'reflection'
  if (recentEmotions.includes('anxiety') || recentEmotions.includes('stress')) category = 'anxiety'
  else if (recent && recent <= 2.5) category = 'self_compassion'
  else if (recent && recent >= 4) category = 'gratitude'
  else category = ['reflection', 'growth', 'relationships', 'gratitude'][Number(today.slice(-2)) % 4]

  const list = db.prepare('SELECT * FROM prompts WHERE category = ? ORDER BY id').all(category)
  const seed = [...today].reduce((a, c) => a + c.charCodeAt(0), req.userId)
  res.json({ ...list[seed % list.length], reason: category })
})

// ---------- Coping toolbox ----------
const TOOLS = ['breathing', 'grounding', 'body_scan', 'self_compassion', 'gratitude']

router.get('/toolbox/sessions', (req, res) => {
  const rows = db.prepare('SELECT * FROM toolbox_sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT 50').all(req.userId)
  const summary = db.prepare(`SELECT tool, COUNT(*) sessions, SUM(duration_seconds) seconds,
      AVG(CASE WHEN mood_before IS NOT NULL AND mood_after IS NOT NULL THEN mood_after - mood_before END) avg_lift
      FROM toolbox_sessions WHERE user_id = ? GROUP BY tool`).all(req.userId)
  res.json({ sessions: rows, summary })
})

router.post('/toolbox/sessions', (req, res) => {
  const tool = String(req.body.tool || '')
  if (!TOOLS.includes(tool)) throw new HttpError(400, `Tool must be one of: ${TOOLS.join(', ')}`)
  const d = {
    user_id: req.userId,
    tool,
    duration_seconds: v.int(req.body.duration_seconds, 'Duration', { min: 0, max: 7200 }) ?? 0,
    mood_before: v.int(req.body.mood_before, 'Mood before', { min: 1, max: 5 }) ?? null,
    mood_after: v.int(req.body.mood_after, 'Mood after', { min: 1, max: 5 }) ?? null,
  }
  const { lastInsertRowid } = db.prepare(`INSERT INTO toolbox_sessions (user_id, tool, duration_seconds, mood_before, mood_after)
    VALUES (@user_id, @tool, @duration_seconds, @mood_before, @mood_after)`).run(d)
  res.status(201).json(db.prepare('SELECT * FROM toolbox_sessions WHERE id = ?').get(lastInsertRowid))
})

// ---------- Habit goals ----------
function goalsWithProgress(userId, today) {
  const weekStart = addDays(today, -((new Date(today + 'T00:00:00Z').getUTCDay() + 6) % 7)) // Monday
  const goals = db.prepare('SELECT * FROM goals WHERE user_id = ? AND archived = 0 ORDER BY id').all(userId)
  const checks = db.prepare('SELECT date FROM goal_checkins WHERE goal_id = ? AND date >= ? ORDER BY date')
  return goals.map((g) => {
    const dates = checks.all(g.id, addDays(today, -27)).map((r) => r.date)
    return {
      ...g,
      week_start: weekStart,
      done_this_week: dates.filter((d) => d >= weekStart && d <= today).length,
      done_today: dates.includes(today),
      recent_dates: dates,
    }
  })
}

router.get('/goals', (req, res) => {
  res.json(goalsWithProgress(req.userId, v.date(req.query.today, 'today') || todayStr()))
})

router.post('/goals', (req, res) => {
  const count = db.prepare('SELECT COUNT(*) c FROM goals WHERE user_id = ? AND archived = 0').get(req.userId).c
  if (count >= 8) throw new HttpError(400, 'You can track up to 8 habits at a time')
  const { lastInsertRowid } = db.prepare('INSERT INTO goals (user_id, title, icon, target_per_week) VALUES (?, ?, ?, ?)').run(
    req.userId,
    v.str(req.body.title, 'Title', { required: true, min: 1, max: 60 }),
    v.str(req.body.icon, 'Icon', { max: 8 }) || '🌱',
    v.int(req.body.target_per_week, 'Target', { min: 1, max: 7 }) ?? 3,
  )
  res.status(201).json(db.prepare('SELECT * FROM goals WHERE id = ?').get(lastInsertRowid))
})

router.patch('/goals/:id', (req, res) => {
  const g = db.prepare('SELECT * FROM goals WHERE id = ? AND user_id = ?').get(req.params.id, req.userId)
  if (!g) throw new HttpError(404, 'Habit not found')
  const next = {
    ...g,
    title: v.str(req.body.title, 'Title', { min: 1, max: 60 }) ?? g.title,
    icon: v.str(req.body.icon, 'Icon', { max: 8 }) ?? g.icon,
    target_per_week: v.int(req.body.target_per_week, 'Target', { min: 1, max: 7 }) ?? g.target_per_week,
    archived: req.body.archived === undefined ? g.archived : req.body.archived ? 1 : 0,
  }
  db.prepare('UPDATE goals SET title=@title, icon=@icon, target_per_week=@target_per_week, archived=@archived WHERE id=@id').run(next)
  res.json(next)
})

router.delete('/goals/:id', (req, res) => {
  const r = db.prepare('DELETE FROM goals WHERE id = ? AND user_id = ?').run(req.params.id, req.userId)
  if (!r.changes) throw new HttpError(404, 'Habit not found')
  res.status(204).end()
})

// Toggle a check-in for a date (defaults to today)
router.post('/goals/:id/toggle', (req, res) => {
  const g = db.prepare('SELECT id FROM goals WHERE id = ? AND user_id = ?').get(req.params.id, req.userId)
  if (!g) throw new HttpError(404, 'Habit not found')
  const today = v.date(req.body.today, 'today') || todayStr()
  const date = v.date(req.body.date, 'date') || today
  if (date > today) throw new HttpError(400, "You can't check in for a future day")
  const exists = db.prepare('SELECT 1 FROM goal_checkins WHERE goal_id = ? AND date = ?').get(g.id, date)
  if (exists) db.prepare('DELETE FROM goal_checkins WHERE goal_id = ? AND date = ?').run(g.id, date)
  else db.prepare('INSERT INTO goal_checkins (goal_id, date) VALUES (?, ?)').run(g.id, date)
  res.json(goalsWithProgress(req.userId, today).find((x) => x.id === g.id))
})

export default router
