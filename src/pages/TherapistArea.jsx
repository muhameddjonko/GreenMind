import { useState } from 'react'
import { Inbox, Check, X, CheckCheck, ShieldCheck, Loader2, Save } from 'lucide-react'
import { api } from '../lib/api'
import { todayStr, formatDate, formatDateTime } from '../lib/constants'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useLoad, PageHeader, Spinner, ErrorBox, Empty } from '../components/app/ui'
import { useT } from '../i18n'
import { TherapistCard, STATUS_STYLE } from './Therapists'

function RequestCard({ a, onUpdate }) {
  const { t } = useT()
  const toast = useToast()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState('')
  const open = ['requested', 'confirmed'].includes(a.status)
  const past = a.date < todayStr()

  const act = async (status) => {
    if (status === 'declined' && !confirm(t('therapistArea.declineConfirm', { name: a.client_name }))) return
    setBusy(status)
    try {
      const updated = await api.patch(`/therapist/requests/${a.id}`, { status, ...(message.trim() ? { response_note: message.trim() } : {}) })
      onUpdate(updated)
      setMessage('')
      toast(t('therapistArea.updated'))
    } catch (e) { toast(e.message, 'error') } finally { setBusy('') }
  }

  const btn = (status, Icon, label, cls) => (
    <button onClick={() => act(status)} disabled={!!busy} className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium disabled:opacity-50 ${cls}`}>
      {busy === status ? <Loader2 size={16} className="animate-spin" /> : <Icon size={16} />}{label}
    </button>
  )

  return (
    <li className="card space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-forest-900">{t('therapistArea.from', { name: a.client_name })}</p>
          <p className="text-sm text-earth-700">
            {t('therapists.at', { date: formatDate(a.date, { weekday: 'long', month: 'long', day: 'numeric' }), time: a.time })} · {t(`therapists.modes.${a.mode}`)}
          </p>
          <p className="text-xs text-earth-500 mt-0.5">{formatDateTime(a.created_at)}</p>
        </div>
        <span className={`text-xs px-2.5 py-1 rounded-full self-start ${STATUS_STYLE[a.status]}`}>{t(`therapists.status.${a.status}`)}</span>
      </div>
      {a.note && (
        <div className="bg-beige-50 border border-beige-200 rounded-lg p-3 text-sm">
          <p className="text-xs font-medium text-earth-600 mb-1">{t('therapistArea.clientNote')}</p>
          <p className="text-earth-800 whitespace-pre-line">{a.note}</p>
        </div>
      )}
      {a.response_note && (
        <div className="bg-forest-50 border border-forest-200 rounded-lg p-3 text-sm">
          <p className="text-xs font-medium text-forest-700 mb-1">{t('therapistArea.yourMessage')}</p>
          <p className="text-earth-800 whitespace-pre-line">{a.response_note}</p>
        </div>
      )}
      {open && (
        <>
          <textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={500} rows={2} placeholder={t('therapistArea.messagePh')}
            className="w-full p-3 border border-beige-300 rounded-lg outline-none focus:ring-2 focus:ring-forest-500 text-sm" />
          <div className="flex flex-wrap gap-2">
            {a.status === 'requested' && btn('confirmed', Check, t('therapistArea.confirm'), 'bg-forest-600 text-white hover:bg-forest-700')}
            {a.status === 'confirmed' && past && btn('completed', CheckCheck, t('therapistArea.complete'), 'bg-forest-600 text-white hover:bg-forest-700')}
            {a.status === 'confirmed' && !past && btn('completed', CheckCheck, t('therapistArea.complete'), 'border border-beige-300 text-earth-800 hover:bg-beige-50')}
            {btn('declined', X, t('therapistArea.decline'), 'border border-amber-300 text-amber-800 hover:bg-amber-50')}
          </div>
        </>
      )}
    </li>
  )
}

export function TherapistRequests() {
  const { t } = useT()
  const { data, error, loading, reload, setData } = useLoad(() => api.get('/therapist/requests'), [])
  const update = (u) => setData((list) => list.map((x) => (x.id === u.id ? { ...x, ...u } : x)))

  const groups = {
    requested: (data || []).filter((a) => a.status === 'requested'),
    confirmed: (data || []).filter((a) => a.status === 'confirmed'),
    closed: (data || []).filter((a) => !['requested', 'confirmed'].includes(a.status)),
  }

  return (
    <>
      <PageHeader title={t('therapistArea.inboxTitle')} subtitle={t('therapistArea.inboxSub')} />
      <p className="flex items-start gap-2 text-sm text-earth-700 bg-beige-100 border border-beige-200 rounded-lg px-4 py-3 mb-6">
        <ShieldCheck size={16} className="shrink-0 mt-0.5 text-forest-700" />{t('therapistArea.privacy')}
      </p>
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <Spinner /> : !data?.length ? (
        <div className="card"><Empty icon={Inbox} title={t('therapistArea.empty')} text={t('therapistArea.emptyText')} /></div>
      ) : (
        <div className="space-y-8">
          {Object.entries(groups).map(([key, list]) => list.length > 0 && (
            <section key={key}>
              <h2 className="font-bold text-forest-900 mb-3">{t(`therapistArea.groups.${key}`)} <span className="text-earth-500 font-normal">({list.length})</span></h2>
              <ul className="space-y-3">{list.map((a) => <RequestCard key={a.id} a={a} onUpdate={update} />)}</ul>
            </section>
          ))}
        </div>
      )}
    </>
  )
}

export function TherapistListing() {
  const { t } = useT()
  const toast = useToast()
  const { user, setUser } = useAuth()
  const th = user.therapist
  const [form, setForm] = useState(() => ({
    title: th.title, specialty: th.specialty, location: th.location, price: th.price, bio: th.bio,
    languages: th.languages.join(', '), insurance: th.insurance.join(', '), modes: th.modes, accepting: th.accepting,
  }))
  const [busy, setBusy] = useState(false)
  const list = (s) => s.split(',').map((x) => x.trim()).filter(Boolean)

  const save = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      const updated = await api.patch('/therapist/listing', { ...form, price: Number(form.price), languages: list(form.languages), insurance: list(form.insurance) })
      setUser({ ...user, therapist: updated })
      toast(t('therapistArea.listingSaved'))
    } catch (err) { toast(err.message, 'error') } finally { setBusy(false) }
  }

  const input = 'w-full mt-1 px-4 py-2.5 border border-beige-300 rounded-lg focus:ring-2 focus:ring-forest-500 outline-none'
  const preview = { ...th, ...form, price: Number(form.price) || 0, languages: list(form.languages), insurance: list(form.insurance), has_account: true }
  const toggleMode = (m) => setForm((f) => ({ ...f, modes: f.modes.includes(m) ? f.modes.filter((x) => x !== m) : [...f.modes, m] }))

  return (
    <>
      <PageHeader title={t('therapistArea.listingTitle')} subtitle={t('therapistArea.listingSub')} />
      <div className="grid lg:grid-cols-2 gap-6 items-start">
        <form onSubmit={save} className="card space-y-4">
          <label className="flex items-center justify-between bg-forest-50 border border-forest-200 rounded-lg px-4 py-3">
            <span className="font-medium text-forest-900">{t('therapistArea.accepting')}</span>
            <input type="checkbox" className="w-5 h-5 accent-forest-600" checked={form.accepting} onChange={(e) => setForm({ ...form, accepting: e.target.checked })} />
          </label>
          <label className="block"><span className="text-sm font-medium text-forest-900">{t('auth.title')}</span>
            <input className={input} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required maxLength={80} /></label>
          <label className="block"><span className="text-sm font-medium text-forest-900">{t('auth.specialty')}</span>
            <input className={input} value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })} required maxLength={60} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block"><span className="text-sm font-medium text-forest-900">{t('auth.location')}</span>
              <input className={input} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} required maxLength={60} /></label>
            <label className="block"><span className="text-sm font-medium text-forest-900">{t('auth.price')}</span>
              <input type="number" min={0} max={1000} className={input} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required /></label>
          </div>
          <label className="block"><span className="text-sm font-medium text-forest-900">{t('auth.languages')}</span>
            <input className={input} value={form.languages} onChange={(e) => setForm({ ...form, languages: e.target.value })} /></label>
          <label className="block"><span className="text-sm font-medium text-forest-900">{t('therapistArea.insurance')}</span>
            <input className={input} value={form.insurance} onChange={(e) => setForm({ ...form, insurance: e.target.value })} /></label>
          <div>
            <span className="text-sm font-medium text-forest-900">{t('auth.modes')}</span>
            <div className="flex gap-4 mt-2 text-sm text-earth-800">
              {['online', 'in-person'].map((m) => (
                <label key={m} className="flex items-center gap-2">
                  <input type="checkbox" className="accent-forest-600" checked={form.modes.includes(m)} onChange={() => toggleMode(m)} />
                  {m === 'online' ? t('therapists.online') : t('therapists.inPerson')}
                </label>
              ))}
            </div>
          </div>
          <label className="block"><span className="text-sm font-medium text-forest-900">{t('auth.bio')}</span>
            <textarea className={input} rows={4} maxLength={600} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} /></label>
          <button disabled={busy} className="btn-primary flex items-center gap-2">{busy ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}{t('therapistArea.saveListing')}</button>
        </form>
        <div className="space-y-3 lg:sticky lg:top-8">
          <p className="text-sm font-semibold text-earth-600 uppercase tracking-wide">{t('therapistArea.preview')}</p>
          <TherapistCard t={preview} />
        </div>
      </div>
    </>
  )
}
