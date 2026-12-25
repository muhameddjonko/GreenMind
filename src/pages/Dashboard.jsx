import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ResponsiveContainer, ComposedChart, Line, Bar, XAxis, YAxis, Tooltip, CartesianGrid, BarChart, Cell } from 'recharts'
import { BookOpen, Flame, SmilePlus, Wind, TrendingUp, TrendingDown, Minus, Moon, Sparkles, CalendarDays, Plus, Check, Trash2 } from 'lucide-react'
import { api } from '../lib/api'
import { todayStr, formatDate, moodOf, emojiFor, SENTIMENT_STYLE, weekdayName } from '../lib/constants'
import { useT } from '../i18n'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useLoad, Spinner, ErrorBox, PageHeader, Modal } from '../components/app/ui'

const INSIGHT_ICON = { up: TrendingUp, down: TrendingDown, steady: Minus, sleep: Moon, weekday: CalendarDays, emotion: Sparkles, toolbox: Wind }

function Stat({ icon: Icon, value, label, sub, tone = 'forest' }) {
  return (
    <div className="card">
      <div className="flex items-center justify-between mb-3">
        <Icon className={tone === 'forest' ? 'text-forest-600' : 'text-earth-600'} size={22} />
        <span className="text-2xl font-bold text-forest-900">{value}</span>
      </div>
      <h3 className="font-semibold text-forest-800">{label}</h3>
      {sub && <p className="text-earth-600 text-sm">{sub}</p>}
    </div>
  )
}

function Heatmap({ data }) {
  const { t } = useT()
  const shade = (n) => (n === 0 ? '#f2ebe0' : n === 1 ? '#9dd49d' : n === 2 ? '#4a9a4a' : '#1f5f1f')
  const weeks = []
  for (let i = 0; i < data.length; i += 7) weeks.push(data.slice(i, i + 7))
  return (
    <div className="overflow-x-auto">
      <div className="flex gap-1 w-max">
        {weeks.map((w, i) => (
          <div key={i} className="flex flex-col gap-1">
            {w.map((d) => (
              <div key={d.date} title={d.count ? t('dashboard.activityTip.some', { date: formatDate(d.date), n: d.count }) : t('dashboard.activityTip.none', { date: formatDate(d.date) })}
                className="w-3.5 h-3.5 rounded-sm" style={{ background: shade(d.count) }} />
            ))}
          </div>
        ))}
      </div>
      <div className="flex items-center gap-1 text-xs text-earth-600 mt-3">
        {t('dashboard.less')} {[0, 1, 2, 3].map((n) => <span key={n} className="w-3 h-3 rounded-sm inline-block" style={{ background: shade(n) }} />)} {t('dashboard.more')}
      </div>
    </div>
  )
}

function Habits() {
  const { t } = useT()
  const toast = useToast()
  const today = todayStr()
  const { data: goals, setData, loading, reload } = useLoad(() => api.get('/goals', { today }), [today])
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState({ title: '', icon: '🌱', target_per_week: 3 })

  const toggle = async (g) => {
    const updated = await api.post(`/goals/${g.id}/toggle`, { today })
    setData((list) => list.map((x) => (x.id === g.id ? updated : x)))
  }
  const add = async (e) => {
    e.preventDefault()
    try {
      await api.post('/goals', form)
      setAdding(false)
      setForm({ title: '', icon: '🌱', target_per_week: 3 })
      reload()
    } catch (err) { toast(err.message, 'error') }
  }
  const remove = async (g) => {
    if (!confirm(t('dashboard.removeHabit', { title: g.title }))) return
    await api.del(`/goals/${g.id}`)
    reload()
  }

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold text-forest-900">{t('dashboard.habits')}</h2>
        <button onClick={() => setAdding(true)} className="text-forest-700 hover:text-forest-900 flex items-center gap-1 text-sm font-medium"><Plus size={16} />{t('common.add')}</button>
      </div>
      {loading && !goals ? <Spinner /> : (
        <ul className="space-y-3">
          {goals?.length === 0 && <li className="text-sm text-earth-600">{t('dashboard.noHabits')}</li>}
          {goals?.map((g) => {
            const pct = Math.min(100, (g.done_this_week / g.target_per_week) * 100)
            return (
              <li key={g.id} className="group flex items-center gap-3">
                <button onClick={() => toggle(g)} aria-label={t(g.done_today ? 'dashboard.markUndone' : 'dashboard.markDone', { title: g.title })}
                  className={`w-9 h-9 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors
                    ${g.done_today ? 'bg-forest-600 border-forest-600 text-white' : 'border-beige-300 hover:border-forest-400'}`}>
                  {g.done_today ? <Check size={18} /> : <span>{g.icon}</span>}
                </button>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium text-forest-900 truncate">{g.title}</span>
                    <span className="text-earth-600">{t('dashboard.progress', { done: g.done_this_week, target: g.target_per_week })}</span>
                  </div>
                  <div className="h-2 bg-beige-100 rounded-full mt-1.5 overflow-hidden">
                    <div className="h-full bg-forest-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>
                <button onClick={() => remove(g)} className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-earth-400 hover:text-amber-700" aria-label={t('dashboard.remove', { title: g.title })}><Trash2 size={16} /></button>
              </li>
            )
          })}
        </ul>
      )}
      <Modal open={adding} onClose={() => setAdding(false)} title={t('dashboard.newHabit')}>
        <form onSubmit={add} className="space-y-4">
          <div className="flex gap-3">
            <input value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })} maxLength={4} className="w-16 text-center text-2xl border border-beige-300 rounded-lg" aria-label="Emoji" />
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required maxLength={60} placeholder={t('dashboard.habitPh')} className="flex-1 px-4 py-2 border border-beige-300 rounded-lg" />
          </div>
          <label className="block text-sm text-forest-900 font-medium">{t('dashboard.timesPerWeek', { n: form.target_per_week })}
            <input type="range" min={1} max={7} value={form.target_per_week} onChange={(e) => setForm({ ...form, target_per_week: Number(e.target.value) })} className="w-full accent-forest-600" />
          </label>
          <button className="btn-primary w-full">{t('dashboard.addHabit')}</button>
        </form>
      </Modal>
    </div>
  )
}

export default function Dashboard() {
  const { user } = useAuth()
  const { t, lang } = useT() // lang: re-render charts with the new locale
  const [days, setDays] = useState(30)
  const today = todayStr()
  const { data: s, error, loading, reload } = useLoad(() => api.get('/stats', { today, days }), [today, days])
  const { data: recent } = useLoad(() => api.get('/entries', { limit: 4 }), [])

  if (loading && !s) return <Spinner />
  if (error && !s) return <ErrorBox error={error} onRetry={reload} />

  const hour = new Date().getHours()
  const greet = t(hour < 12 ? 'dashboard.morning' : hour < 18 ? 'dashboard.afternoon' : 'dashboard.evening')
  const checkedToday = s.series.at(-1)?.checkins > 0
  const goalPct = Math.min(100, Math.round((s.totals.activeDaysThisWeek / s.totals.weeklyGoal) * 100))
  const insightText = (i) => {
    const p = { ...i.params }
    if (i.type === 'weekday') { p.best = weekdayName(p.best); p.worst = weekdayName(p.worst) }
    if (i.type === 'emotion') p.emotion = t(`emotions.${p.emotion}`)
    return i.params ? t(`dashboard.insights.${i.type}`, p) : i.text
  }
  const weekdayData = s.weekdayMood.map((d) => ({ ...d, day: weekdayName(d.dayIndex, 'short') }))
  const chartData = s.series.map((d) => ({ ...d, label: formatDate(d.date, { month: 'short', day: 'numeric' }), lang }))

  return (
    <>
      <PageHeader title={t('dashboard.greet', { greet, name: user.name.split(' ')[0] })} subtitle={t('dashboard.subtitle')}>
        <Link to="/journal/new" className="btn-primary flex items-center gap-2"><BookOpen size={18} />{t('dashboard.write')}</Link>
        <Link to="/check-in" className="btn-secondary flex items-center gap-2"><SmilePlus size={18} />{t('dashboard.checkIn')}</Link>
      </PageHeader>

      {!checkedToday && (
        <Link to="/check-in" className="block mb-6 bg-forest-50 border border-forest-200 rounded-2xl p-5 hover:bg-forest-100 transition-colors">
          <p className="font-semibold text-forest-900">{t('dashboard.checkinTitle')}</p>
          <p className="text-forest-700 text-sm">{t('dashboard.checkinText')}</p>
        </Link>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Stat icon={Flame} value={s.streaks.current} label={t('dashboard.streak')} sub={t('dashboard.longest', { n: s.streaks.longest })} />
        <Stat icon={SmilePlus} value={s.totals.avgMood ? `${moodOf(s.totals.avgMood)?.emoji} ${s.totals.avgMood}` : '–'} label={t('dashboard.avgMood')} sub={t('dashboard.lastDays', { n: days })} tone="earth" />
        <Stat icon={BookOpen} value={s.totals.entries} label={t('dashboard.entries')} sub={t('dashboard.entriesSub', { week: s.totals.entriesThisWeek, words: s.totals.avgWords })} />
        <Stat icon={Wind} value={s.totals.toolboxMinutes} label={t('dashboard.mindful')} sub={t('dashboard.mindfulSub', { n: s.totals.toolboxSessions })} tone="earth" />
      </div>

      <div className="grid lg:grid-cols-3 gap-6 mb-6">
        <div className="card lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-forest-900">{t('dashboard.moodSleep')}</h2>
            <div className="flex bg-beige-100 rounded-lg p-1 text-sm">
              {[14, 30, 90].map((d) => (
                <button key={d} onClick={() => setDays(d)} className={`px-3 py-1 rounded-md ${days === d ? 'bg-white shadow-sm text-forest-900 font-medium' : 'text-earth-600'}`}>{d}d</button>
              ))}
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ left: -20, right: 0, top: 5 }}>
                <CartesianGrid stroke="#f2ebe0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#7a5f42' }} interval="preserveStartEnd" minTickGap={24} />
                <YAxis yAxisId="mood" domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} tick={{ fontSize: 11, fill: '#7a5f42' }} />
                <YAxis yAxisId="sleep" orientation="right" domain={[0, 12]} hide />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e9dcc7' }}
                  formatter={(v, n) => (n === t('dashboard.sleep') ? [t('dashboard.hours', { n: v }), n] : [v, n])} />
                <Bar yAxisId="sleep" dataKey="sleep" name={t('dashboard.sleep')} fill="#e9dcc7" radius={[4, 4, 0, 0]} barSize={8} />
                <Line yAxisId="mood" type="monotone" dataKey="mood" name={t('dashboard.mood')} stroke="#2e7d2e" strokeWidth={2.5} dot={{ r: 2.5 }} connectNulls />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-earth-600 mt-2">{t('dashboard.chartNote')}</p>
        </div>

        <div className="card">
          <h2 className="text-lg font-bold text-forest-900 mb-4">{t('dashboard.thisWeek')}</h2>
          <div className="flex items-center gap-5">
            <div className="relative w-28 h-28 shrink-0">
              <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                <circle cx="18" cy="18" r="15.9" fill="none" stroke="#f2ebe0" strokeWidth="3.2" />
                <circle cx="18" cy="18" r="15.9" fill="none" stroke="#2e7d2e" strokeWidth="3.2" strokeLinecap="round"
                  strokeDasharray={`${goalPct} 100`} />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-bold text-forest-900">{s.totals.activeDaysThisWeek}</span>
                <span className="text-xs text-earth-600">{t('dashboard.ofDays', { n: s.totals.weeklyGoal })}</span>
              </div>
            </div>
            <p className="text-sm text-earth-700">
              {goalPct >= 100 ? t('dashboard.goalReached') : t('dashboard.goalRemaining', { n: s.totals.weeklyGoal - s.totals.activeDaysThisWeek })}
            </p>
          </div>
          <h3 className="font-semibold text-forest-900 mt-6 mb-3">{t('dashboard.topFeelings')}</h3>
          {s.emotions.length === 0 ? <p className="text-sm text-earth-600">{t('dashboard.noFeelings')}</p> : (
            <ul className="space-y-2">
              {s.emotions.slice(0, 5).map((e) => (
                <li key={e.name} className="flex items-center gap-2 text-sm">
                  <span className="w-6">{emojiFor(e.name)}</span>
                  <span className="capitalize w-28 text-forest-900 truncate">{t(`emotions.${e.name}`)}</span>
                  <div className="flex-1 h-2 bg-beige-100 rounded-full overflow-hidden">
                    <div className="h-full bg-earth-400 rounded-full" style={{ width: `${(e.count / s.emotions[0].count) * 100}%` }} />
                  </div>
                  <span className="text-earth-600 w-6 text-right">{e.count}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6 mb-6">
        <div className="card lg:col-span-2">
          <h2 className="text-lg font-bold text-forest-900 mb-4">{t('dashboard.insightsTitle')}</h2>
          {s.insights.length === 0 ? (
            <p className="text-earth-600 text-sm">{t('dashboard.noInsights')}</p>
          ) : (
            <ul className="space-y-3">
              {s.insights.map((i, idx) => {
                const Icon = INSIGHT_ICON[i.type] || Sparkles
                return (
                  <li key={idx} className="flex gap-3 bg-beige-50 border border-beige-200 rounded-xl p-4">
                    <Icon size={20} className="text-forest-600 shrink-0 mt-0.5" />
                    <span className="text-earth-800">{insightText(i)}</span>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
        <Habits />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="card">
          <h2 className="text-lg font-bold text-forest-900 mb-4">{t('dashboard.activity')}</h2>
          <Heatmap data={s.heatmap} />
        </div>
        <div className="card">
          <h2 className="text-lg font-bold text-forest-900 mb-4">{t('dashboard.byWeekday')}</h2>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weekdayData} margin={{ left: -28, right: 0 }}>
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#7a5f42' }} />
                <YAxis domain={[0, 5]} ticks={[1, 3, 5]} tick={{ fontSize: 11, fill: '#7a5f42' }} />
                <Tooltip formatter={(v) => [v ?? t('dashboard.noData'), t('dashboard.avgMoodTip')]} contentStyle={{ borderRadius: 12 }} />
                <Bar dataKey="mood" radius={[6, 6, 0, 0]}>
                  {weekdayData.map((d) => <Cell key={d.dayIndex} fill={moodOf(d.mood)?.color || '#e9dcc7'} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-forest-900">{t('dashboard.recent')}</h2>
            <Link to="/journal" className="text-sm text-forest-700 font-medium">{t('dashboard.viewAll')}</Link>
          </div>
          {!recent?.items?.length ? (
            <p className="text-sm text-earth-600">{t('dashboard.noEntries')} <Link to="/journal/new" className="text-forest-700 underline">{t('dashboard.writeFirst')}</Link>.</p>
          ) : (
            <ul className="space-y-3">
              {recent.items.map((e) => (
                <li key={e.id}>
                  <Link to={`/journal/${e.id}`} className="block rounded-lg p-3 bg-beige-50 hover:bg-beige-100 border border-beige-200">
                    <div className="flex justify-between text-xs text-earth-600 mb-1">
                      <span>{formatDate(e.entry_date)}</span>
                      {e.sentiment_label && <span className={`px-2 rounded-full capitalize ${SENTIMENT_STYLE[e.sentiment_label]}`}>{t(`sentiment.${e.sentiment_label}`)}</span>}
                    </div>
                    <p className="text-sm text-forest-900 font-medium truncate">{e.title || e.content}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  )
}
