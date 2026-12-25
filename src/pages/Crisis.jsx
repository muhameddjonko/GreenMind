import { Link } from 'react-router-dom'
import { Phone, Globe, ArrowLeft, HeartHandshake, ShieldCheck, MessageCircle } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useT, LanguageSwitch } from '../i18n'

// Keep this list short, accurate and easy to verify. Check numbers before deploying in a new region.
const LINES = [
  { region: 'ba', items: [['ambulance', '124'], ['police', '122']] },
  { region: 'eu', items: [['emergency', '112']] },
  { region: 'us', items: [['lifeline', '988'], ['emergency', '911']] },
  { region: 'uk', items: [['samaritans', '116 123'], ['ukEmergency', '999']] },
]

// Renders a translated sentence with the phone numbers in bold
function WithNumbers({ text, nums }) {
  const parts = text.split(/(\{\w+\})/g)
  return parts.map((p, i) => {
    const m = p.match(/^\{(\w+)\}$/)
    return m ? <strong key={i}>{nums[m[1]]}</strong> : p
  })
}

export default function Crisis() {
  const { user } = useAuth()
  const { t, lang } = useT()
  return (
    <div className="min-h-screen bg-gradient-to-br from-beige-50 via-white to-forest-50" lang={lang}>
      <header className="bg-white/90 border-b border-beige-200">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link to={user ? (user.role === 'therapist' ? '/therapist/requests' : '/dashboard') : '/'} className="flex items-center gap-2 text-earth-700"><ArrowLeft size={18} />{t('crisis.back')}</Link>
          <LanguageSwitch />
        </div>
      </header>
      <main className="max-w-4xl mx-auto px-4 py-10 space-y-8">
        <div>
          <h1 className="text-3xl font-bold text-forest-900 flex items-center gap-3"><HeartHandshake className="text-forest-600 shrink-0" size={32} />{t('crisis.title')}</h1>
          <p className="text-earth-700 mt-3 text-lg">{t('crisis.intro')}</p>
        </div>

        <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-6">
          <p className="font-bold text-amber-950 text-lg">{t('crisis.emergency')}</p>
          <p className="text-amber-900 mt-1"><WithNumbers text={t('crisis.emergencyText')} nums={{ amb: '124', pol: '122', eu: '112', us: '911' }} /></p>
        </div>

        <div className="grid md:grid-cols-2 gap-5">
          {LINES.map((l) => (
            <div key={l.region} className="card">
              <h2 className="font-bold text-forest-900 mb-3">{t(`crisis.regions.${l.region}`)}</h2>
              <ul className="space-y-2">
                {l.items.map(([name, num]) => (
                  <li key={name} className="flex items-center justify-between gap-3">
                    <span className="text-earth-800 text-sm">{t(`crisis.lines.${name}`)}</span>
                    <a href={`tel:${num.replace(/\s/g, '')}`} className="flex items-center gap-1.5 bg-forest-600 text-white px-3 py-1.5 rounded-lg font-semibold text-sm hover:bg-forest-700 shrink-0"><Phone size={14} />{num}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="card">
            <h2 className="font-bold text-forest-900 mb-3">{t('crisis.anywhere')}</h2>
            <p className="text-sm text-earth-800 mb-3">{t('crisis.anywhereText')}</p>
            <a href="https://findahelpline.com" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-forest-700 font-semibold underline"><Globe size={16} />findahelpline.com</a>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-5">
          <div className="card">
            <h2 className="font-bold text-forest-900 mb-3 flex items-center gap-2"><ShieldCheck size={18} />{t('crisis.rightNow')}</h2>
            <ul className="list-disc pl-5 space-y-2 text-earth-800 text-sm">
              {t('crisis.rn').map((x) => <li key={x}>{x}</li>)}
              <li>{t('crisis.rnBreath')} <Link to={user ? '/toolbox?tool=breathing' : '/login'} className="underline">{t('crisis.openBreathing')}</Link>.</li>
            </ul>
          </div>
          <div className="card">
            <h2 className="font-bold text-forest-900 mb-3 flex items-center gap-2"><MessageCircle size={18} />{t('crisis.worried')}</h2>
            <ul className="list-disc pl-5 space-y-2 text-earth-800 text-sm">{t('crisis.w').map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
        </div>
        <p className="text-xs text-earth-600">{t('crisis.disclaimer')}</p>
      </main>
    </div>
  )
}
