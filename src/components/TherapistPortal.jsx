import { Link } from 'react-router-dom'
import { MapPin, Star, ArrowRight } from 'lucide-react'
import { api } from '../lib/api'
import { useLoad } from './app/ui'
import { useT } from '../i18n'

export default function TherapistPortal() {
  const { t } = useT()
  const { data, error } = useLoad(() => api.get('/therapists'), [])
  const items = data?.items.slice(0, 4) || []

  return (
    <section id="therapists" className="py-20 px-4 sm:px-6 lg:px-8 bg-white">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="text-3xl lg:text-5xl font-bold text-forest-900 mb-6">
            {t('landing.portalA')}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-forest-600 to-earth-600">{t('landing.portalB')}</span>
          </h2>
          <p className="text-xl text-earth-700 max-w-3xl mx-auto">{t('landing.portalText')}</p>
        </div>

        {error ? (
          <p className="text-center text-earth-600">{t('landing.apiDown')}</p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {items.map((th) => (
              <div key={th.id} className="bg-beige-50 p-6 rounded-2xl border border-beige-200">
                <div className="flex items-start justify-between">
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-forest-400 to-earth-500 text-white font-bold flex items-center justify-center mb-4">
                    {th.name.replace(/^Dr\.\s*/, '').split(' ').map((p) => p[0]).slice(0, 2).join('')}
                  </div>
                  {!th.has_account && <span className="text-[11px] font-semibold uppercase bg-beige-200 text-earth-700 px-2 py-0.5 rounded-full">{t('therapists.sample')}</span>}
                </div>
                <h3 className="font-bold text-forest-900">{th.name}</h3>
                <p className="text-forest-600 text-sm font-medium">{th.specialty}</p>
                <div className="flex items-center justify-between mt-3 text-sm text-earth-700">
                  <span className="flex items-center gap-1"><MapPin size={14} />{th.location}</span>
                  {th.review_count > 0 && <span className="flex items-center gap-1"><Star size={14} className="fill-amber-400 text-amber-400" />{th.rating}</span>}
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="text-center mt-10">
          <Link to="/therapists" className="btn-primary inline-flex items-center gap-2">{t('landing.browse')} <ArrowRight size={18} /></Link>
          <p className="text-xs text-earth-500 mt-3">{t('landing.portalNote')}</p>
        </div>
      </div>
    </section>
  )
}
