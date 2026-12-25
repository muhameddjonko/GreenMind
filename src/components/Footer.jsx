import { Link } from 'react-router-dom'
import { Mail, LifeBuoy } from 'lucide-react'
import { useT, LanguageSwitch } from '../i18n'

export default function Footer() {
  const { t } = useT()
  return (
    <footer className="bg-forest-900 text-white py-16 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="grid md:grid-cols-4 gap-8">
          <div className="space-y-4">
            <div className="flex items-center space-x-2"><div className="text-2xl">🍃</div><span className="text-xl font-bold">GreenMind</span></div>
            <p className="text-forest-200">{t('landing.footerTag')}</p>
            <LanguageSwitch dark />
          </div>
          <div>
            <h3 className="font-bold mb-4">{t('landing.app')}</h3>
            <ul className="space-y-2 text-forest-200">
              <li><Link to="/journal" className="hover:text-white">{t('nav.journal')}</Link></li>
              <li><Link to="/check-in" className="hover:text-white">{t('nav.checkin')}</Link></li>
              <li><Link to="/toolbox" className="hover:text-white">{t('nav.toolbox')}</Link></li>
              <li><Link to="/therapists" className="hover:text-white">{t('landing.findTherapist')}</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="font-bold mb-4">{t('landing.support')}</h3>
            <ul className="space-y-2 text-forest-200">
              <li><Link to="/help" className="hover:text-white flex items-center gap-2"><LifeBuoy size={16} />{t('landing.crisisLink')}</Link></li>
              <li><a href="#features" className="hover:text-white">{t('nav.features')}</a></li>
              <li><Link to="/profile" className="hover:text-white">{t('landing.privacyLink')}</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="font-bold mb-4">{t('landing.contact')}</h3>
            <a href="mailto:hello@greenmind.app" className="text-forest-200 hover:text-white flex items-center gap-2"><Mail size={18} />hello@greenmind.app</a>
          </div>
        </div>
        <div className="border-t border-forest-800 mt-12 pt-8 text-center text-forest-200 text-sm space-y-2">
          <p>{t('landing.footerNote')}</p>
          <p>&copy; {new Date().getFullYear()} GreenMind. {t('landing.rights')}</p>
        </div>
      </div>
    </footer>
  )
}
