import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Loader2, Trash2, BookOpen, Wind, CheckCircle2 } from 'lucide-react'
import { api } from '../lib/api'
import { todayStr, formatDate, formatTime, moodOf, emojiFor } from '../lib/constants'
import { useToast } from '../context/ToastContext'
import { useLoad, PageHeader, MoodPicker, EmotionChips, Spinner } from '../components/app/ui'
import { useT } from '../i18n'

export default function CheckIn() {
  const { t } = useT()
  const toast = useToast()
  const [params] = useSearchParams()
  const today = todayStr()
  const [form, setForm] = useState({ mood: null, energy: 3, sleep_hours: 7, emotions: [], note: '' })
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(null)
  const history = useLoad(() => api.get('/moods', { days: 14, today }), [today])

  const submit = async (e) => {
    e.preventDefault()
    if (!form.mood) return toast(t('checkin.pickFirst'), 'error')
    setBusy(true)
    try {
      const saved = await api.post('/moods', { ...form, log_date: today })
      setDone(saved)
      history.setData((h) => [saved, ...(h || [])])
      setForm({ mood: null, energy: 3, sleep_hours: 7, emotions: [], note: '' })
    } catch (err) { toast(err.message, 'error') } finally { setBusy(false) }
  }

  const remove = async (id) => {
    await api.del(`/moods/${id}`)
    history.setData((h) => h.filter((x) => x.id !== id))
  }

  return (
    <>
      <PageHeader title={params.get('welcome') ? t('checkin.welcomeTitle') : t('checkin.title')}
        subtitle={params.get('welcome') ? t('checkin.welcomeSub') : t('checkin.sub')} />

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          {done ? (
            <div className="card text-center py-12 space-y-4">
              <CheckCircle2 size={48} className="mx-auto text-forest-600" />
              <h2 className="text-2xl font-bold text-forest-900">{t('checkin.doneTitle', { emoji: moodOf(done.mood).emoji })}</h2>
              <p className="text-earth-700 max-w-md mx-auto">
                {done.mood <= 2 ? t('checkin.doneLow') : done.mood >= 4 ? t('checkin.doneHigh') : t('checkin.doneMid')}
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <Link to="/journal/new" className="btn-primary flex items-center gap-2"><BookOpen size={18} />{t('checkin.writeAbout')}</Link>
                {done.mood <= 3 && <Link to="/toolbox" className="btn-secondary flex items-center gap-2"><Wind size={18} />{t('checkin.openToolbox')}</Link>}
                <Link to="/dashboard" className="btn-secondary">{t('checkin.goDashboard')}</Link>
              </div>
              <button onClick={() => setDone(null)} className="text-sm text-earth-600 underline">{t('checkin.another')}</button>
            </div>
          ) : (
            <form onSubmit={submit} className="card space-y-7">
              <section>
                <h2 className="font-semibold text-forest-900 mb-3">{t('checkin.howFeeling')}</h2>
                <MoodPicker value={form.mood} onChange={(mood) => setForm({ ...form, mood })} size="lg" />
              </section>
              <section>
                <h2 className="font-semibold text-forest-900 mb-3">{t('checkin.emotionsQ')} <span className="font-normal text-earth-600 text-sm">{t('common.optional')}</span></h2>
                <EmotionChips value={form.emotions} onChange={(emotions) => setForm({ ...form, emotions })} />
              </section>
              <section className="grid sm:grid-cols-2 gap-6">
                <label className="block">
                  <span className="font-semibold text-forest-900">{t('checkin.energy', { v: t('checkin.energyLevels')[form.energy - 1] })}</span>
                  <input type="range" min={1} max={5} value={form.energy} onChange={(e) => setForm({ ...form, energy: Number(e.target.value) })} className="w-full accent-forest-600 mt-3" />
                </label>
                <label className="block">
                  <span className="font-semibold text-forest-900">{t('checkin.sleep', { h: form.sleep_hours })}</span>
                  <input type="range" min={0} max={12} step={0.5} value={form.sleep_hours} onChange={(e) => setForm({ ...form, sleep_hours: Number(e.target.value) })} className="w-full accent-forest-600 mt-3" />
                </label>
              </section>
              <label className="block">
                <span className="font-semibold text-forest-900">{t('checkin.mindQ')} <span className="font-normal text-earth-600 text-sm">{t('common.optional')}</span></span>
                <textarea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} maxLength={500} rows={3}
                  className="w-full mt-2 p-3 border border-beige-300 rounded-lg focus:ring-2 focus:ring-forest-500 outline-none" placeholder={t('checkin.notePh')} />
              </label>
              <button disabled={busy || !form.mood} className="btn-primary w-full sm:w-auto flex items-center justify-center gap-2 disabled:opacity-50">
                {busy && <Loader2 size={18} className="animate-spin" />}{t('checkin.save')}
              </button>
            </form>
          )}
        </div>

        <div className="card">
          <h2 className="font-bold text-forest-900 mb-4">{t('checkin.last14')}</h2>
          {history.loading && !history.data ? <Spinner /> : !history.data?.length ? (
            <p className="text-sm text-earth-600">{t('checkin.empty')}</p>
          ) : (
            <ul className="space-y-3 max-h-[32rem] overflow-y-auto pr-1">
              {history.data.map((m) => (
                <li key={m.id} className="group flex gap-3 items-start bg-beige-50 border border-beige-200 rounded-lg p-3">
                  <span className="text-2xl">{moodOf(m.mood).emoji}</span>
                  <div className="flex-1 min-w-0 text-sm">
                    <p className="font-medium text-forest-900">{formatDate(m.log_date)} <span className="text-earth-500 font-normal">· {formatTime(m.created_at)}</span></p>
                    <p className="text-earth-600">{m.sleep_hours != null && t('checkin.sleepH', { h: m.sleep_hours })}{m.energy && ` · ${t('checkin.energyN', { n: m.energy })}`}</p>
                    {m.emotions.length > 0 && <p className="text-earth-700 capitalize">{m.emotions.map((x) => `${emojiFor(x)} ${t(`emotions.${x}`)}`).join('  ')}</p>}
                    {m.note && <p className="text-earth-800 mt-1 italic">"{m.note}"</p>}
                  </div>
                  <button onClick={() => remove(m.id)} className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-earth-400 hover:text-amber-700" aria-label={t('checkin.delete')}><Trash2 size={16} /></button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  )
}
