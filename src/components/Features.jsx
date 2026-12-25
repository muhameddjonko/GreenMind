import { PenLine, Activity, LineChart, Wind, Users, ShieldCheck, SmilePlus, Target } from 'lucide-react'
import { useT } from '../i18n'

const ICONS = [PenLine, SmilePlus, Activity, LineChart, Wind, Target, Users, ShieldCheck]

export default function Features() {
  const { t } = useT()
  return (
    <section id="features" className="py-20 px-4 sm:px-6 lg:px-8 bg-white">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-3xl lg:text-5xl font-bold text-forest-900 mb-6">
            {t('landing.featuresA')}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-forest-600 to-earth-600">{t('landing.featuresB')}</span>
          </h2>
          <p className="text-xl text-earth-700 max-w-3xl mx-auto">{t('landing.featuresSub')}</p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {t('landing.features').map(([title, desc], i) => {
            const Icon = ICONS[i]
            return (
              <div key={title} className="bg-beige-50 p-7 rounded-2xl hover:bg-beige-100 transition-colors border border-beige-200">
                <div className="bg-forest-100 w-12 h-12 rounded-lg flex items-center justify-center mb-5"><Icon className="text-forest-600" size={24} /></div>
                <h3 className="text-lg font-bold text-forest-900 mb-3">{title}</h3>
                <p className="text-earth-700 leading-relaxed text-sm">{desc}</p>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
