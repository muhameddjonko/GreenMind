import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { X, LifeBuoy, Loader2 } from 'lucide-react'
import { MOODS, EMOTIONS } from '../../lib/constants'
import { useT, translate } from '../../i18n'

/** Load data on mount / when deps change. Returns { data, error, loading, reload, setData }. */
export function useLoad(fn, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fn, deps)
  const reload = useCallback(() => {
    setState((s) => ({ ...s, loading: true }))
    return run()
      .then((data) => setState({ data, error: null, loading: false }))
      .catch((error) => setState((s) => ({ ...s, error, loading: false })))
  }, [run])
  useEffect(() => { reload() }, [reload])
  const setData = (updater) => setState((s) => ({ ...s, data: typeof updater === 'function' ? updater(s.data) : updater }))
  return { ...state, reload, setData }
}

export function Spinner({ label }) {
  label = label || translate('common.loading')
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-earth-600">
      <Loader2 className="animate-spin" size={20} /> <span>{label}</span>
    </div>
  )
}

export function ErrorBox({ error, onRetry }) {
  if (!error) return null
  return (
    <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl p-4 flex items-center justify-between gap-4">
      <span>{error.message}</span>
      {onRetry && <button className="underline font-medium" onClick={onRetry}>{translate('common.tryAgain')}</button>}
    </div>
  )
}

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-forest-900">{title}</h1>
        {subtitle && <p className="text-earth-700 mt-1">{subtitle}</p>}
      </div>
      {children && <div className="flex gap-3 flex-wrap">{children}</div>}
    </div>
  )
}

export function MoodPicker({ value, onChange, size = 'md' }) {
  const { t } = useT()
  const big = size === 'lg'
  return (
    <div className="flex gap-2 flex-wrap" role="radiogroup" aria-label={t('dashboard.mood')}>
      {MOODS.map((m) => {
        const active = value === m.value
        return (
          <button
            key={m.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(active ? null : m.value)}
            className={`flex flex-col items-center rounded-xl border-2 transition-all
              ${big ? 'w-20 py-3' : 'w-16 py-2'}
              ${active ? 'border-forest-500 bg-forest-50 scale-105 shadow-sm' : 'border-beige-200 bg-white hover:border-beige-400'}`}
          >
            <span className={big ? 'text-3xl' : 'text-2xl'}>{m.emoji}</span>
            <span className="text-xs text-earth-700 mt-1">{t(`moods.${m.value}`)}</span>
          </button>
        )
      })}
    </div>
  )
}

export function EmotionChips({ value = [], onChange }) {
  const { t } = useT()
  const toggle = (k) => onChange(value.includes(k) ? value.filter((x) => x !== k) : [...value, k])
  return (
    <div className="flex flex-wrap gap-2">
      {EMOTIONS.map((e) => {
        const active = value.includes(e.key)
        return (
          <button
            key={e.key}
            type="button"
            aria-pressed={active}
            onClick={() => toggle(e.key)}
            className={`px-3 py-1.5 rounded-full text-sm border transition-colors capitalize
              ${active ? 'bg-forest-600 border-forest-600 text-white' : 'bg-white border-beige-300 text-earth-700 hover:border-forest-400'}`}
          >
            {e.emoji} {t(`emotions.${e.key}`)}
          </button>
        )
      })}
    </div>
  )
}

export function CrisisBanner({ onClose }) {
  const { t } = useT()
  return (
    <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-5 text-amber-950" role="alert">
      <div className="flex items-start gap-3">
        <LifeBuoy className="shrink-0 mt-0.5 text-amber-700" />
        <div className="flex-1 space-y-2">
          <p className="font-semibold">{t('crisis.bannerTitle')}</p>
          <p className="text-sm">{t('crisis.bannerText', { amb: '124', eu: '112', us: '911' })}</p>
          <Link to="/help" className="inline-block text-sm font-semibold underline">{t('crisis.bannerLink')}</Link>
        </div>
        {onClose && <button onClick={onClose} aria-label={t('common.dismiss')}><X size={18} /></button>}
      </div>
    </div>
  )
}

export function Modal({ open, onClose, title, children, wide }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-forest-900/40 p-0 sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`bg-white w-full ${wide ? 'sm:max-w-2xl' : 'sm:max-w-lg'} rounded-t-2xl sm:rounded-2xl shadow-xl max-h-[92vh] overflow-y-auto animate-fade-in`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-beige-200 sticky top-0 bg-white">
          <h2 className="text-lg font-bold text-forest-900">{title}</h2>
          <button onClick={onClose} className="p-1 text-earth-600 hover:text-forest-800" aria-label={translate('common.close')}><X size={20} /></button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  )
}

export function Empty({ icon: Icon, title, text, action }) {
  return (
    <div className="text-center py-12 px-4">
      {Icon && <div className="mx-auto w-14 h-14 rounded-full bg-forest-50 flex items-center justify-center mb-4"><Icon className="text-forest-600" /></div>}
      <h3 className="font-semibold text-forest-900">{title}</h3>
      {text && <p className="text-earth-600 text-sm mt-1 max-w-sm mx-auto">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
