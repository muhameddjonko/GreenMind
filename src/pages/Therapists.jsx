import { useEffect, useState } from 'react'
import { MapPin, Star, Search, Video, Building2, Languages, CalendarCheck, Loader2, Info, MessageSquare } from 'lucide-react'
import { api } from '../lib/api'
import { todayStr, formatDate } from '../lib/constants'
import { useToast } from '../context/ToastContext'
import { useLoad, PageHeader, Spinner, ErrorBox, Modal, Empty } from '../components/app/ui'
import { useT } from '../i18n'

function nextWeekday(d = new Date()) {
  const x = new Date(d)
  x.setDate(x.getDate() + 1)
  while (x.getDay() === 0 || x.getDay() === 6) x.setDate(x.getDate() + 1)
  return todayStr(x)
}

export function Initials({ name, size = 'w-14 h-14 text-lg' }) {
  const i = name.replace(/^Dr\.\s*/, '').split(' ').map((p) => p[0]).slice(0, 2).join('')
  return <div className={`${size} rounded-full bg-gradient-to-br from-forest-400 to-earth-500 text-white font-bold flex items-center justify-center shrink-0`}>{i}</div>
}

export const STATUS_STYLE = {
  requested: 'bg-amber-50 text-amber-800', confirmed: 'bg-forest-100 text-forest-800', declined: 'bg-beige-100 text-earth-600',
  cancelled: 'bg-beige-100 text-earth-500', completed: 'bg-beige-200 text-earth-700', past: 'bg-beige-200 text-earth-700',
}

/** One therapist card; also used as the preview on the therapist's own listing page. */
export function TherapistCard({ t: th, onBook }) {
  const { t } = useT()
  const bookable = th.has_account && th.accepting
  return (
    <div className="card flex flex-col">
      <div className="flex gap-4 mb-4">
        <Initials name={th.name} />
        <div className="flex-1 min-w-0">
          <h3 className="text-lg font-bold text-forest-900 flex items-center gap-2 flex-wrap">
            {th.name}
            {!th.has_account && <span className="text-[11px] font-semibold uppercase tracking-wide bg-beige-200 text-earth-700 px-2 py-0.5 rounded-full">{t('therapists.sample')}</span>}
          </h3>
          <p className="text-sm text-earth-700">{th.title}</p>
          <p className="text-forest-700 font-medium text-sm mt-0.5">{th.specialty}</p>
        </div>
        <div className="text-right shrink-0">
          <p className="text-lg font-bold text-forest-900">${th.price}</p>
          <p className="text-xs text-earth-600">{t('therapists.perSession')}</p>
        </div>
      </div>
      {th.bio && <p className="text-sm text-earth-800 mb-4 flex-1">{th.bio}</p>}
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-earth-700 mb-4">
        {th.review_count > 0
          ? <span className="flex items-center gap-1"><Star size={14} className="fill-amber-400 text-amber-400" />{th.rating} ({th.review_count})</span>
          : <span className="text-xs bg-forest-50 text-forest-700 px-2 py-0.5 rounded-full">{t('therapists.newListing')}</span>}
        <span className="flex items-center gap-1"><MapPin size={14} />{th.location}</span>
        {th.languages.length > 0 && <span className="flex items-center gap-1"><Languages size={14} />{th.languages.join(', ')}</span>}
        <span className="flex items-center gap-1">{th.modes.includes('online') ? <Video size={14} /> : <Building2 size={14} />}{th.modes.map((m) => t(`therapists.modes.${m}`)).join(' / ')}</span>
      </div>
      {th.insurance.length > 0 && <div className="flex flex-wrap gap-1.5 mb-4">{th.insurance.map((i) => <span key={i} className="text-xs bg-beige-100 text-earth-700 px-2 py-0.5 rounded-full">{i}</span>)}</div>}
      {onBook && (bookable
        ? <button onClick={() => onBook(th)} className="btn-primary w-full flex items-center justify-center gap-2"><CalendarCheck size={18} />{t('therapists.request')}</button>
        : <button disabled className="w-full py-3 rounded-lg bg-beige-100 text-earth-500 font-medium">{th.has_account ? t('therapists.notAccepting') : t('therapists.sampleCantBook')}</button>)}
    </div>
  )
}

function BookingModal({ therapist, onClose, onBooked }) {
  const { t } = useT()
  const toast = useToast()
  const [date, setDate] = useState(nextWeekday())
  const [slots, setSlots] = useState(null)
  const [time, setTime] = useState('')
  const [mode, setMode] = useState(therapist.modes[0])
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setSlots(null); setTime('')
    api.get(`/therapists/${therapist.id}/availability`, { date }).then((d) => setSlots(d.slots)).catch(() => setSlots([]))
  }, [date, therapist.id])

  const book = async () => {
    setBusy(true)
    try {
      await api.post('/appointments', { therapist_id: therapist.id, date, time, mode, note, today: todayStr() })
      toast(t('therapists.sent', { name: therapist.name }))
      onBooked()
    } catch (e) { toast(e.message, 'error') } finally { setBusy(false) }
  }

  return (
    <Modal open onClose={onClose} title={t('therapists.book', { name: therapist.name })}>
      <div className="space-y-5">
        <label className="block">
          <span className="text-sm font-medium text-forest-900">{t('therapists.date')}</span>
          <input type="date" value={date} min={todayStr()} onChange={(e) => setDate(e.target.value)} className="w-full mt-1 border border-beige-300 rounded-lg px-3 py-2" />
        </label>
        <div>
          <p className="text-sm font-medium text-forest-900 mb-2">{t('therapists.time')}</p>
          {slots === null ? <Loader2 className="animate-spin text-earth-500" /> : slots.length === 0 ? (
            <p className="text-sm text-earth-600">{t('therapists.noSlots')}</p>
          ) : (
            <div className="grid grid-cols-4 gap-2">
              {slots.map((s) => (
                <button key={s.time} disabled={!s.available} onClick={() => setTime(s.time)} aria-pressed={time === s.time}
                  className={`py-2 rounded-lg border text-sm ${time === s.time ? 'bg-forest-600 text-white border-forest-600' : s.available ? 'border-beige-300 hover:border-forest-400' : 'border-beige-200 text-beige-400 line-through cursor-not-allowed'}`}>
                  {s.time}
                </button>
              ))}
            </div>
          )}
        </div>
        {therapist.modes.length > 1 && (
          <div className="flex gap-2">
            {therapist.modes.map((m) => (
              <button key={m} onClick={() => setMode(m)} aria-pressed={mode === m} className={`flex-1 py-2 rounded-lg border text-sm ${mode === m ? 'bg-forest-50 border-forest-500 text-forest-900 font-medium' : 'border-beige-300'}`}>
                {m === 'online' ? t('therapists.online') : t('therapists.inPerson')}
              </button>
            ))}
          </div>
        )}
        <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={3} placeholder={t('therapists.notePh')}
          className="w-full p-3 border border-beige-300 rounded-lg outline-none focus:ring-2 focus:ring-forest-500" />
        <button onClick={book} disabled={!time || busy} className="btn-primary w-full disabled:opacity-50 flex items-center justify-center gap-2">
          {busy && <Loader2 size={18} className="animate-spin" />}
          {time ? t('therapists.requestBtn', { when: t('therapists.at', { date: formatDate(date), time }) }) : t('therapists.requestSession')}
        </button>
        <p className="text-xs text-earth-600">{t('therapists.bookingNote')}</p>
      </div>
    </Modal>
  )
}

export default function Therapists() {
  const { t } = useT()
  const [tab, setTab] = useState('find')
  const [f, setF] = useState({ q: '', location: '', specialty: '', language: '', mode: '', insurance: '', sort: '', accepting: '' })
  const [booking, setBooking] = useState(null)
  const [q, setQ] = useState('')
  useEffect(() => { const timer = setTimeout(() => setF((x) => ({ ...x, q })), 300); return () => clearTimeout(timer) }, [q])

  const list = useLoad(() => api.get('/therapists', f), [JSON.stringify(f)])
  const appts = useLoad(() => api.get('/appointments'), [])

  const cancel = async (a) => {
    if (!confirm(t('therapists.cancelConfirm', { name: a.therapist_name, date: formatDate(a.date) }))) return
    await api.patch(`/appointments/${a.id}/cancel`)
    appts.reload()
  }

  const sel = (key, label, options) => (
    <select value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} className="border border-beige-300 rounded-lg px-3 py-2 bg-white text-sm" aria-label={label}>
      <option value="">{label}</option>
      {options?.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  )
  const upcoming = (appts.data || []).filter((a) => ['requested', 'confirmed'].includes(a.status) && a.date >= todayStr())
  const tabCls = (on) => `px-4 py-2 rounded-md text-sm ${on ? 'bg-white shadow-sm font-medium text-forest-900' : 'text-earth-700'}`

  return (
    <>
      <PageHeader title={t('therapists.title')} subtitle={t('therapists.sub')}>
        <div className="flex bg-beige-100 rounded-lg p-1">
          <button onClick={() => setTab('find')} className={tabCls(tab === 'find')}>{t('therapists.tabFind')}</button>
          <button onClick={() => setTab('mine')} className={tabCls(tab === 'mine')}>
            {t('therapists.tabMine')}{upcoming.length > 0 && <span className="ml-1.5 bg-forest-600 text-white rounded-full px-1.5 text-xs">{upcoming.length}</span>}
          </button>
        </div>
      </PageHeader>

      {tab === 'find' ? (
        <>
          <div className="flex items-start gap-2 text-sm text-earth-700 bg-beige-100 border border-beige-200 rounded-lg px-4 py-3 mb-4">
            <Info size={16} className="shrink-0 mt-0.5" /> {t('therapists.sampleNote')}
          </div>
          <div className="card mb-6 space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-earth-500" size={18} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('therapists.search')} className="w-full pl-10 pr-4 py-2.5 border border-beige-300 rounded-lg outline-none focus:ring-2 focus:ring-forest-500" />
            </div>
            <div className="flex flex-wrap gap-2">
              {sel('location', t('therapists.allLocations'), list.data?.filters.locations)}
              {sel('specialty', t('therapists.allSpecialties'), list.data?.filters.specialties)}
              {sel('language', t('therapists.anyLanguage'), list.data?.filters.languages)}
              {sel('insurance', t('therapists.anyInsurance'), list.data?.filters.insurance)}
              <select value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })} className="border border-beige-300 rounded-lg px-3 py-2 bg-white text-sm" aria-label={t('therapists.anyMode')}>
                <option value="">{t('therapists.anyMode')}</option><option value="online">{t('therapists.online')}</option><option value="in-person">{t('therapists.inPerson')}</option>
              </select>
              <select value={f.sort} onChange={(e) => setF({ ...f, sort: e.target.value })} className="border border-beige-300 rounded-lg px-3 py-2 bg-white text-sm" aria-label={t('therapists.sort')}>
                {Object.entries(t('therapists.sorts')).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
              <label className="flex items-center gap-2 text-sm text-earth-800 px-2">
                <input type="checkbox" checked={f.accepting === 'true'} onChange={(e) => setF({ ...f, accepting: e.target.checked ? 'true' : '' })} className="accent-forest-600" />{t('therapists.acceptingOnly')}
              </label>
            </div>
          </div>

          <ErrorBox error={list.error} onRetry={list.reload} />
          {list.loading && !list.data ? <Spinner /> : list.data?.items.length === 0 ? (
            <div className="card"><Empty icon={Search} title={t('therapists.noMatch')} text={t('therapists.noMatchText')} /></div>
          ) : (
            <div className="grid md:grid-cols-2 gap-5">
              {list.data?.items.map((th) => <TherapistCard key={th.id} t={th} onBook={setBooking} />)}
            </div>
          )}
        </>
      ) : (
        <div className="card">
          {appts.loading && !appts.data ? <Spinner /> : !appts.data?.length ? (
            <Empty icon={CalendarCheck} title={t('therapists.mineEmpty')} text={t('therapists.mineEmptyText')} action={<button className="btn-primary" onClick={() => setTab('find')}>{t('therapists.tabFind')}</button>} />
          ) : (
            <ul className="divide-y divide-beige-200">
              {appts.data.map((a) => {
                const past = a.date < todayStr()
                const status = past && ['requested', 'confirmed'].includes(a.status) ? 'past' : a.status
                return (
                  <li key={a.id} className="py-4 space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
                      <div>
                        <p className="font-semibold text-forest-900">{a.therapist_name} <span className="font-normal text-earth-600">· {a.therapist_title}</span></p>
                        <p className="text-sm text-earth-700">
                          {t('therapists.at', { date: formatDate(a.date, { weekday: 'long', month: 'long', day: 'numeric' }), time: a.time })} · {t(`therapists.modes.${a.mode}`)}{a.mode === 'in-person' && ` · ${a.therapist_location}`}
                        </p>
                        {a.note && <p className="text-sm text-earth-600 italic mt-1">“{a.note}”</p>}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={`text-xs px-2.5 py-1 rounded-full ${STATUS_STYLE[status]}`}>{t(`therapists.status.${status}`)}</span>
                        {!past && ['requested', 'confirmed'].includes(a.status) && <button onClick={() => cancel(a)} className="text-sm text-amber-700 hover:underline">{t('therapists.cancel')}</button>}
                      </div>
                    </div>
                    {a.response_note && (
                      <div className="flex gap-2 bg-forest-50 border border-forest-200 rounded-lg p-3 text-sm">
                        <MessageSquare size={16} className="text-forest-700 shrink-0 mt-0.5" />
                        <div><p className="font-medium text-forest-900">{t('therapists.replyFrom', { name: a.therapist_name })}</p><p className="text-earth-800 whitespace-pre-line">{a.response_note}</p></div>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
      {booking && <BookingModal therapist={booking} onClose={() => setBooking(null)} onBooked={() => { setBooking(null); appts.reload(); setTab('mine') }} />}
    </>
  )
}
