import { Router } from 'express'
import db from '../db.js'
import { v, todayStr, addDays, weekday } from '../util.js'

const router = Router()
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const round = (n, d = 1) => (n == null || Number.isNaN(n) ? null : Math.round(n * 10 ** d) / 10 ** d)
const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null)

export function computeStreaks(activeDates, today) {
  const set = new Set(activeDates)
  // current streak may start today or yesterday (so it doesn't reset before you write today)
  let current = 0
  let d = set.has(today) ? today : addDays(today, -1)
  while (set.has(d)) { current++; d = addDays(d, -1) }

  const sorted = [...set].sort()
  let longest = 0, run = 0, prev = null
  for (const s of sorted) {
    run = prev && addDays(prev, 1) === s ? run + 1 : 1
    longest = Math.max(longest, run)
    prev = s
  }
  return { current, longest }
}

router.get('/', (req, res) => {
  const uid = req.userId
  const today = v.date(req.query.today, 'today') || todayStr()
  const days = Math.min(180, Math.max(7, Number(req.query.days) || 30))
  const from = addDays(today, -(days - 1))

  const entries = db.prepare('SELECT entry_date, mood, sentiment_score, emotions, word_count FROM entries WHERE user_id = ?').all(uid)
  const moods = db.prepare('SELECT log_date, mood, energy, sleep_hours, emotions FROM mood_logs WHERE user_id = ?').all(uid)
  const tool = db.prepare('SELECT COALESCE(SUM(duration_seconds),0) s, COUNT(*) n FROM toolbox_sessions WHERE user_id = ?').get(uid)

  // --- totals & streaks
  const activeDates = [...entries.map((e) => e.entry_date), ...moods.map((m) => m.log_date)]
  const streaks = computeStreaks(activeDates, today)
  const totalWords = entries.reduce((s, e) => s + e.word_count, 0)
  const weekAgo = addDays(today, -6)

  // --- daily series (mood from check-ins and entries, plus sentiment)
  const byDay = {}
  for (let i = 0; i < days; i++) byDay[addDays(from, i)] = { moods: [], sentiments: [], energy: [], sleep: [], entries: 0, checkins: 0 }
  for (const e of entries) {
    const b = byDay[e.entry_date]; if (!b) continue
    b.entries++
    if (e.mood) b.moods.push(e.mood)
    if (e.sentiment_score != null) b.sentiments.push(e.sentiment_score)
  }
  for (const m of moods) {
    const b = byDay[m.log_date]; if (!b) continue
    b.checkins++
    b.moods.push(m.mood)
    if (m.energy) b.energy.push(m.energy)
    if (m.sleep_hours != null) b.sleep.push(m.sleep_hours)
  }
  const series = Object.entries(byDay).map(([date, b]) => ({
    date,
    mood: round(avg(b.moods)),
    sentiment: round(avg(b.sentiments), 2),
    energy: round(avg(b.energy)),
    sleep: round(avg(b.sleep)),
    entries: b.entries,
    checkins: b.checkins,
  }))

  // --- emotions in range
  const emotionCounts = {}
  for (const e of entries) if (e.entry_date >= from) for (const x of JSON.parse(e.emotions)) emotionCounts[x] = (emotionCounts[x] || 0) + 1
  for (const m of moods) if (m.log_date >= from) for (const x of JSON.parse(m.emotions)) emotionCounts[x] = (emotionCounts[x] || 0) + 1
  const emotions = Object.entries(emotionCounts).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name, count]) => ({ name, count }))

  // --- activity heatmap (last 16 weeks)
  const heatFrom = addDays(today, -111)
  const heat = {}
  for (const d of activeDates) if (d >= heatFrom && d <= today) heat[d] = (heat[d] || 0) + 1
  const heatmap = Array.from({ length: 112 }, (_, i) => { const d = addDays(heatFrom, i); return { date: d, count: heat[d] || 0 } })

  // --- weekday averages (all time)
  const wd = Array.from({ length: 7 }, () => [])
  for (const m of moods) wd[weekday(m.log_date)].push(m.mood)
  for (const e of entries) if (e.mood) wd[weekday(e.entry_date)].push(e.mood)
  const weekdayMood = wd.map((arr, i) => ({ day: WEEKDAYS[i].slice(0, 3), dayIndex: i, mood: round(avg(arr)), n: arr.length }))

  // --- insights (plain-language patterns, only when there's enough data)
  const insights = []
  const last7 = series.slice(-7).map((s) => s.mood).filter((x) => x != null)
  const prev7 = series.slice(-14, -7).map((s) => s.mood).filter((x) => x != null)
  if (last7.length >= 3 && prev7.length >= 3) {
    const diff = avg(last7) - avg(prev7)
    if (diff >= 0.4) insights.push({ type: 'up', params: { diff: diff.toFixed(1) }, text: `Your mood is up ${diff.toFixed(1)} points compared with the week before. Whatever you're doing, it's helping.` })
    else if (diff <= -0.4) insights.push({ type: 'down', params: { diff: Math.abs(diff).toFixed(1) }, text: `Your mood dipped ${Math.abs(diff).toFixed(1)} points this week. Be gentle with yourself, and consider a toolbox exercise or reaching out to someone.` })
    else insights.push({ type: 'steady', params: {}, text: 'Your mood has been fairly steady over the past two weeks.' })
  }
  const sleepPairs = moods.filter((m) => m.sleep_hours != null)
  const good = sleepPairs.filter((m) => m.sleep_hours >= 7).map((m) => m.mood)
  const poor = sleepPairs.filter((m) => m.sleep_hours < 7).map((m) => m.mood)
  if (good.length >= 3 && poor.length >= 3 && avg(good) - avg(poor) >= 0.3)
    insights.push({ type: 'sleep', params: { good: avg(good).toFixed(1), poor: avg(poor).toFixed(1) }, text: `On days you sleep 7+ hours, your mood averages ${avg(good).toFixed(1)} vs ${avg(poor).toFixed(1)} otherwise.` })
  const ranked = weekdayMood.filter((w) => w.n >= 2 && w.mood != null).sort((a, b) => b.mood - a.mood)
  if (ranked.length >= 3) insights.push({ type: 'weekday', params: { best: ranked[0].dayIndex, worst: ranked.at(-1).dayIndex }, text: `${WEEKDAYS[WEEKDAYS.findIndex((d) => d.startsWith(ranked[0].day))]}s tend to be your best days; ${WEEKDAYS[WEEKDAYS.findIndex((d) => d.startsWith(ranked.at(-1).day))]}s are usually harder.` })
  if (emotions[0]) insights.push({ type: 'emotion', params: { emotion: emotions[0].name, days }, text: `"${emotions[0].name}" has come up most often in the last ${days} days.` })
  const lift = db.prepare(`SELECT AVG(mood_after - mood_before) l, COUNT(*) n FROM toolbox_sessions
      WHERE user_id = ? AND mood_before IS NOT NULL AND mood_after IS NOT NULL`).get(uid)
  if (lift.n >= 2 && lift.l > 0) insights.push({ type: 'toolbox', params: { lift: lift.l.toFixed(1) }, text: `Toolbox exercises have lifted your mood by ${lift.l.toFixed(1)} points on average.` })

  const user = db.prepare('SELECT weekly_goal FROM users WHERE id = ?').get(uid)
  res.json({
    today,
    days,
    totals: {
      entries: entries.length,
      checkins: moods.length,
      words: totalWords,
      avgWords: entries.length ? Math.round(totalWords / entries.length) : 0,
      entriesThisWeek: entries.filter((e) => e.entry_date >= weekAgo && e.entry_date <= today).length,
      activeDaysThisWeek: new Set(activeDates.filter((d) => d >= weekAgo && d <= today)).size,
      weeklyGoal: user?.weekly_goal ?? 4,
      toolboxMinutes: Math.round(tool.s / 60),
      toolboxSessions: tool.n,
      avgMood: round(avg(series.map((s) => s.mood).filter((x) => x != null))),
    },
    streaks,
    series,
    emotions,
    heatmap,
    weekdayMood,
    insights,
  })
})

export default router
