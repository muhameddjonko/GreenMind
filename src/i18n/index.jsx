import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import en from './en'
import bs from './bs'

export const DICTS = { en, bs }
const KEY = 'greenmind_lang'

function initialLang() {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved === 'en' || saved === 'bs') return saved
  } catch { /* storage unavailable */ }
  const nav = (typeof navigator !== 'undefined' && navigator.language) || 'en'
  return /^(bs|hr|sr|sh|cnr)/i.test(nav) ? 'bs' : 'en'
}

// Module-level copy so non-React code (api.js, date formatting) can use the current language
let current = initialLang()
export const getLang = () => current
export const locale = () => (current === 'bs' ? 'bs-BA' : 'en-GB')

const lookup = (dict, key) => key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), dict)

/** translate(key, params): {name} placeholders; params.n picks a plural form when the value is an object. */
export function translate(key, params = {}, lang = current) {
  let val = lookup(DICTS[lang], key)
  if (val === undefined) val = lookup(DICTS.en, key)
  if (val === undefined) return key
  if (val && typeof val === 'object' && !Array.isArray(val) && 'other' in val && 'n' in params) {
    const form = new Intl.PluralRules(lang === 'bs' ? 'bs' : 'en').select(Number(params.n))
    val = val[form] ?? val.other
  }
  if (typeof val !== 'string') return val
  return val.replace(/\{(\w+)\}/g, (_, k) => (params[k] ?? `{${k}}`))
}

/** Message for an API error: translated by code when we know it, otherwise the server's text. */
export function errorText(err) {
  if (err?.code && lookup(DICTS[current], `errors.${err.code}`)) return translate(`errors.${err.code}`)
  return err?.message || translate('errors.server_error')
}

const I18nContext = createContext(null)

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => (current = initialLang()))
  const setLang = useCallback((l) => {
    current = l
    try { localStorage.setItem(KEY, l) } catch { /* ignore */ }
    document.documentElement.lang = l
    setLangState(l)
  }, [])
  const t = useCallback((key, params) => translate(key, params, lang), [lang])
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export const useT = () => useContext(I18nContext)
export const hasSavedLang = () => { try { return !!localStorage.getItem(KEY) } catch { return false } }

export function LanguageSwitch({ className = '', dark = false }) {
  const { lang, setLang, t } = useT()
  return (
    <div className={`inline-flex rounded-lg p-0.5 text-xs font-semibold ${dark ? 'bg-forest-800' : 'bg-beige-100'} ${className}`} role="group" aria-label={t('lang.label')}>
      {['bs', 'en'].map((l) => (
        <button key={l} type="button" onClick={() => setLang(l)} aria-pressed={lang === l} title={t(`lang.${l}`)} aria-label={t(`lang.${l}`)}
          className={`px-2 py-1 rounded-md uppercase ${lang === l ? (dark ? 'bg-forest-600 text-white' : 'bg-white text-forest-900 shadow-sm') : dark ? 'text-forest-200' : 'text-earth-600'}`}>
          {l}
        </button>
      ))}
    </div>
  )
}
