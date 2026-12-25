import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Loader2, HeartHandshake, Stethoscope } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useT, LanguageSwitch } from '../i18n'

const EMPTY_PRACTICE = { title: '', specialty: '', location: '', price: 50, languages: '', modes: ['online'], bio: '' }

export default function Auth({ mode = 'login' }) {
  const { user, login, register } = useAuth()
  const { t } = useT()
  const nav = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [role, setRole] = useState('user')
  const [practice, setPractice] = useState(EMPTY_PRACTICE)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const isLogin = mode === 'login'

  if (user) {
    const home = user.role === 'therapist' ? '/therapist/requests' : location.state?.from || '/dashboard'
    return <Navigate to={home} replace />
  }

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (isLogin) {
        const u = await login(form.email, form.password)
        nav(u.role === 'therapist' ? '/therapist/requests' : location.state?.from || '/dashboard', { replace: true })
      } else {
        const body = { ...form, role }
        if (role === 'therapist') body.practice = { ...practice, price: Number(practice.price), languages: practice.languages.split(',').map((s) => s.trim()).filter(Boolean) }
        const u = await register(body)
        nav(u.role === 'therapist' ? '/therapist/listing' : '/check-in?welcome=1', { replace: true })
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const field = 'w-full px-4 py-3 border border-beige-300 rounded-lg focus:ring-2 focus:ring-forest-500 focus:border-transparent outline-none'
  const roleBtn = (r, Icon, label) => (
    <button type="button" onClick={() => setRole(r)} aria-pressed={role === r}
      className={`flex-1 flex items-start gap-2 text-left p-3 rounded-lg border-2 text-sm ${role === r ? 'border-forest-500 bg-forest-50 text-forest-900' : 'border-beige-200 text-earth-700'}`}>
      <Icon size={18} className="shrink-0 mt-0.5" />{label}
    </button>
  )
  const toggleMode = (m) => setPractice((p) => ({ ...p, modes: p.modes.includes(m) ? p.modes.filter((x) => x !== m) : [...p.modes, m] }))

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-beige-50">
      <div className="hidden lg:flex flex-col justify-between p-12 bg-gradient-to-br from-forest-700 to-forest-900 text-white">
        <Link to="/" className="flex items-center gap-2 text-xl font-bold"><span className="text-2xl">🍃</span>GreenMind</Link>
        <div className="space-y-6 max-w-md">
          <p className="text-3xl font-semibold leading-snug">{t('auth.quote')}</p>
          <ul className="space-y-3 text-forest-100">{t('auth.bullets').map((b) => <li key={b}>{b}</li>)}</ul>
        </div>
        <p className="text-forest-200 text-sm">{t('auth.privacy')}</p>
      </div>

      <div className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="w-full max-w-sm space-y-5 py-8">
          <div className="flex items-center justify-between">
            <Link to="/" className="lg:hidden flex items-center gap-2 text-xl font-bold text-forest-800"><span className="text-2xl">🍃</span>GreenMind</Link>
            <LanguageSwitch className="ml-auto" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-forest-900">{isLogin ? t('auth.welcomeBack') : t('auth.createSpace')}</h1>
            <p className="text-earth-700 mt-2">{isLogin ? t('auth.signInSub') : t('auth.signUpSub')}</p>
          </div>

          {error && <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-lg px-4 py-3 text-sm" role="alert">{error}</div>}

          {!isLogin && (
            <div>
              <p className="text-sm font-medium text-forest-900 mb-2">{t('auth.iAm')}</p>
              <div className="flex gap-2">
                {roleBtn('user', HeartHandshake, t('auth.client'))}
                {roleBtn('therapist', Stethoscope, t('auth.therapist'))}
              </div>
            </div>
          )}

          {!isLogin && (
            <label className="block">
              <span className="text-sm font-medium text-forest-900">{t('auth.name')}</span>
              <input className={field + ' mt-1'} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={60} autoComplete="name" />
            </label>
          )}
          <label className="block">
            <span className="text-sm font-medium text-forest-900">{t('auth.email')}</span>
            <input type="email" className={field + ' mt-1'} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required autoComplete="email" />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-forest-900">{t('auth.password')}</span>
            <input type="password" className={field + ' mt-1'} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={isLogin ? 1 : 8} autoComplete={isLogin ? 'current-password' : 'new-password'} />
            {!isLogin && <span className="text-xs text-earth-600">{t('auth.min8')}</span>}
          </label>

          {!isLogin && role === 'therapist' && (
            <fieldset className="space-y-3 border border-beige-200 rounded-xl p-4 bg-white">
              <legend className="text-sm font-semibold text-forest-900 px-1">{t('auth.practice')}</legend>
              <p className="text-xs text-earth-600">{t('auth.practiceNote')}</p>
              <input className={field} placeholder={t('auth.titlePh')} aria-label={t('auth.title')} value={practice.title} onChange={(e) => setPractice({ ...practice, title: e.target.value })} required maxLength={80} />
              <input className={field} placeholder={t('auth.specialtyPh')} aria-label={t('auth.specialty')} value={practice.specialty} onChange={(e) => setPractice({ ...practice, specialty: e.target.value })} required maxLength={60} />
              <div className="flex gap-2">
                <input className={field} placeholder={t('auth.location')} aria-label={t('auth.location')} value={practice.location} onChange={(e) => setPractice({ ...practice, location: e.target.value })} required maxLength={60} />
                <input type="number" min={0} max={1000} className={field + ' w-28'} aria-label={t('auth.price')} title={t('auth.price')} value={practice.price} onChange={(e) => setPractice({ ...practice, price: e.target.value })} required />
              </div>
              <input className={field} placeholder={t('auth.languages')} aria-label={t('auth.languages')} value={practice.languages} onChange={(e) => setPractice({ ...practice, languages: e.target.value })} />
              <div className="flex gap-4 text-sm text-earth-800">
                {['online', 'in-person'].map((m) => (
                  <label key={m} className="flex items-center gap-2">
                    <input type="checkbox" className="accent-forest-600" checked={practice.modes.includes(m)} onChange={() => toggleMode(m)} />
                    {m === 'online' ? t('therapists.online') : t('therapists.inPerson')}
                  </label>
                ))}
              </div>
              <textarea className={field} rows={2} placeholder={t('auth.bio')} aria-label={t('auth.bio')} maxLength={600} value={practice.bio} onChange={(e) => setPractice({ ...practice, bio: e.target.value })} />
            </fieldset>
          )}

          <button disabled={busy} className="btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-60">
            {busy && <Loader2 size={18} className="animate-spin" />}{isLogin ? t('auth.signIn') : t('auth.createAccount')}
          </button>

          <p className="text-center text-sm text-earth-700">
            {isLogin ? <>{t('auth.newHere')} <Link to="/register" className="text-forest-700 font-semibold">{t('auth.createLink')}</Link></>
              : <>{t('auth.haveAccount')} <Link to="/login" className="text-forest-700 font-semibold">{t('auth.signInLink')}</Link></>}
          </p>
          {isLogin && (
            <div className="text-xs text-earth-600 bg-white border border-beige-200 rounded-lg p-3 space-y-1">
              <p>{t('auth.demo')}</p>
              <p><strong>demo@greenmind.app</strong> / demo1234 ({t('auth.demoUser')})</p>
              <p><strong>lejla@greenmind.app</strong> / therapist123 ({t('auth.demoTherapist')})</p>
            </div>
          )}
        </form>
      </div>
    </div>
  )
}
