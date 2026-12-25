import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useT } from '../i18n'

export default function Hero() {
  const { user } = useAuth()
  const { t } = useT()
  return (
    <section className="pt-16 pb-20 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <div className="space-y-8">
            <h1 className="text-4xl lg:text-6xl font-bold text-forest-900 leading-tight">
              {t('landing.heroA')}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-forest-600 to-earth-600">{t('landing.heroB')}</span>
            </h1>
            <p className="text-xl text-earth-700 leading-relaxed">{t('landing.heroText')}</p>
            <div className="flex flex-col sm:flex-row gap-4">
              <Link to={user ? (user.role === 'therapist' ? '/therapist/requests' : '/journal/new') : '/register'} className="bg-forest-600 text-white px-8 py-4 rounded-lg hover:bg-forest-700 font-semibold text-lg text-center">
                {user ? (user.role === 'therapist' ? t('nav.openApp') : t('landing.writeToday')) : t('landing.start')}
              </Link>
              <a href="#features" className="border-2 border-earth-400 text-earth-700 px-8 py-4 rounded-lg hover:border-earth-500 font-semibold text-lg text-center">
                {t('landing.learnMore')}
              </a>
            </div>
            <div className="flex gap-8 text-sm text-earth-700">
              {t('landing.stats').map(([v, l]) => <div key={l}><p className="text-2xl font-bold text-forest-800">{v}</p>{l}</div>)}
            </div>
          </div>

          <div className="relative">
            <img
              src="https://images.unsplash.com/photo-1506905925346-21bda4d32df4?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80"
              alt={t('landing.imgAlt')}
              className="rounded-2xl shadow-2xl w-full bg-forest-100 min-h-[300px] object-cover"
            />
            <div className="absolute -bottom-6 -left-6 bg-white p-5 rounded-xl shadow-lg border border-beige-200">
              <div className="flex items-center space-x-3">
                <span className="text-2xl">🙂</span>
                <div>
                  <p className="text-sm font-semibold text-forest-800">{t('landing.cardTitle')}</p>
                  <p className="text-xs text-earth-600">{t('landing.cardSub')}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
