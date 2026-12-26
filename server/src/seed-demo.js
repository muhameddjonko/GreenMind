// Creates a demo account with ~6 weeks of realistic sample data.
// Usage: npm run seed   (from /server)   ->  demo@greenmind.app / demo1234
import 'dotenv/config'
import bcrypt from 'bcryptjs'
import db from './db.js'
import { analyzeText } from './analysis.js'
import { encrypt } from './crypto.js'
import { todayStr, addDays } from './util.js'

const EMAIL = 'demo@greenmind.app'
db.prepare('DELETE FROM users WHERE email = ?').run(EMAIL)
const { lastInsertRowid: uid } = db
  .prepare('INSERT INTO users (name, email, password_hash, bio, avatar_color, created_at) VALUES (?, ?, ?, ?, ?, ?)')
  .run('Demo User', EMAIL, bcrypt.hashSync('demo1234', 10), 'Trying to build a steady journaling habit.', '#2e7d2e', addDays(todayStr(), -45) + 'T09:00:00.000Z')

const SAMPLES = [
  ['A calm morning', 'Woke up early and had coffee on the balcony. It felt peaceful and quiet. Grateful for a slow start before classes.', 4, ['morning', 'gratitude']],
  ['Deadline week', 'So many deadlines this week. I feel overwhelmed and stressed, and I keep overthinking whether the project is good enough.', 2, ['university', 'stress']],
  ['Coffee with Amra', 'Met Amra for coffee and we laughed a lot. I forgot how good it feels to talk to someone who really listens. Happy and thankful.', 5, ['friends']],
  ['Tired', 'Didn\'t sleep well. Tired and a bit down all day, not much energy for anything.', 2, ['sleep']],
  ['Small progress', 'Finished the first part of my model. Not perfect, but progress. Feeling hopeful and a bit proud.', 4, ['university', 'wins']],
  ['Walk by the river', 'Long walk by the river after lunch. The air was fresh and I felt more balanced and calm afterwards.', 4, ['nature', 'movement']],
  ['Annoyed', 'Group project frustrations. I was annoyed that I ended up doing most of the work again. It feels unfair.', 2, ['university']],
  ['Sunday reset', 'Cleaned my room, planned the week, called my mom. Content and ready for Monday.', 4, ['family', 'routine']],
]
const EMO = { 1: ['sadness', 'fatigue'], 2: ['stress', 'anxiety'], 3: ['fatigue'], 4: ['calm', 'hope'], 5: ['joy', 'gratitude'] }

const insEntry = db.prepare(`INSERT INTO entries (user_id, title, content, prompt, mood, emotions, tags, sentiment_score, sentiment_label, word_count, is_favorite, entry_date)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
const insMood = db.prepare('INSERT INTO mood_logs (user_id, mood, energy, sleep_hours, emotions, note, log_date) VALUES (?, ?, ?, ?, ?, ?, ?)')
const insTool = db.prepare('INSERT INTO toolbox_sessions (user_id, tool, duration_seconds, mood_before, mood_after, created_at) VALUES (?, ?, ?, ?, ?, ?)')

let rng = 7
const rand = () => ((rng = (rng * 16807) % 2147483647) / 2147483647)

db.transaction(() => {
  const today = todayStr()
  for (let i = 42; i >= 0; i--) {
    const date = addDays(today, -i)
    if (rand() < 0.18 && i > 3) continue // some missed days, but keep the recent streak
    const sleep = Math.round((5.5 + rand() * 3) * 2) / 2
    const trend = (42 - i) / 42 * 0.8 // gentle improvement over time
    const mood = Math.max(1, Math.min(5, Math.round(2.4 + trend + (sleep >= 7 ? 0.8 : -0.3) + (rand() - 0.5) * 1.4)))
    insMood.run(uid, mood, Math.max(1, Math.min(5, mood + Math.round(rand() * 2 - 1))), sleep, JSON.stringify(EMO[mood] || []), '', date)
    if (rand() < 0.6) {
      const [title, content, m, tags] = SAMPLES[Math.floor(rand() * SAMPLES.length)]
      const a = analyzeText(content)
      insEntry.run(uid, encrypt(title), encrypt(content), null, m, JSON.stringify(a.emotions), JSON.stringify(tags), a.score, a.label, a.wordCount, rand() < 0.15 ? 1 : 0, date)
    }
    if (rand() < 0.2) {
      const before = Math.max(1, mood - 1)
      insTool.run(uid, rand() < 0.6 ? 'breathing' : 'grounding', 240, before, Math.min(5, before + 1), date + 'T18:00:00.000Z')
    }
  }
  const goals = [['Journal', '📓', 4], ['Move my body', '🚶', 3], ['Sleep 7+ hours', '😴', 5]]
  for (const [t, icon, target] of goals) {
    const { lastInsertRowid: gid } = db.prepare('INSERT INTO goals (user_id, title, icon, target_per_week) VALUES (?, ?, ?, ?)').run(uid, t, icon, target)
    for (let i = 20; i >= 1; i--) if (rand() < 0.55) db.prepare('INSERT INTO goal_checkins (goal_id, date) VALUES (?, ?)').run(gid, addDays(today, -i))
  }
})()

// Therapist accounts linked to two sample listings, so booking requests reach a real inbox
const THERAPIST_ACCOUNTS = [['lejla@greenmind.app', 'Dr. Lejla Kovač'], ['amar@greenmind.app', 'Amar Hodžić, MA']]
for (const [email, name] of THERAPIST_ACCOUNTS) {
  const listing = db.prepare('SELECT id FROM therapists WHERE name = ?').get(name)
  if (!listing) continue
  db.prepare('DELETE FROM users WHERE email = ?').run(email)
  db.prepare("UPDATE therapists SET source = 'registered', accepting = 1 WHERE id = ?").run(listing.id)
  db.prepare("INSERT INTO users (name, email, password_hash, role, therapist_id, avatar_color) VALUES (?, ?, ?, 'therapist', ?, '#7a5f42')")
    .run(name, email, bcrypt.hashSync('therapist123', 10), listing.id)
}

// A couple of session requests from the demo user
const lejla = db.prepare('SELECT id FROM therapists WHERE name = ?').get('Dr. Lejla Kovač')
if (lejla) {
  let d = addDays(todayStr(), 2)
  while ([0, 6].includes(new Date(d + 'T00:00:00Z').getUTCDay())) d = addDays(d, 1)
  db.prepare("DELETE FROM appointments WHERE therapist_id = ? AND date = ? AND time IN ('10:00','14:00')").run(lejla.id, d)
  const ins = db.prepare('INSERT INTO appointments (user_id, therapist_id, date, time, mode, note, status) VALUES (?, ?, ?, ?, ?, ?, ?)')
  ins.run(uid, lejla.id, d, '10:00', 'online', encrypt('First session. I have been feeling stressed with exams.'), 'requested')
}

console.log(`Demo account ready: ${EMAIL} / demo1234`)
console.log('Therapist accounts: lejla@greenmind.app / therapist123, amar@greenmind.app / therapist123')
