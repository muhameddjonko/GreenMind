import { useState } from 'react'
import { Menu, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useT, LanguageSwitch } from '../i18n'
import { Avatar } from './app/AppLayout'

export default function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const { user } = useAuth()
  const { t } = useT()
  const home = user?.role === 'therapist' ? '/therapist/requests' : '/dashboard'
  const links = (
    <>
      <a href="#features" className="text-earth-600 hover:text-forest-600 font-medium">{t('nav.features')}</a>
      <a href="#journal" className="text-earth-600 hover:text-forest-600 font-medium">{t('nav.tryIt')}</a>
      <a href="#therapists" className="text-earth-600 hover:text-forest-600 font-medium">{t('nav.findHelp')}</a>
      <Link to="/help" className="text-amber-700 hover:text-amber-900 font-medium">{t('nav.crisis')}</Link>
    </>
  )

  return (
    <header className="bg-white/90 backdrop-blur-sm border-b border-beige-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <Link to="/" className="flex items-center space-x-2">
            <div className="text-2xl">🍃</div>
            <span className="text-xl font-bold text-forest-800">GreenMind</span>
          </Link>
          <nav className="hidden md:flex space-x-8">{links}</nav>
          <div className="flex items-center gap-3">
            <LanguageSwitch className="hidden sm:inline-flex" />
            {user ? (
              <>
                <Link to={home} className="btn-primary">{t('nav.openApp')}</Link>
                <Link to="/profile" aria-label={t('nav.profile')}><Avatar user={user} size={34} /></Link>
              </>
            ) : (
              <>
                <Link to="/login" className="hidden sm:inline text-earth-700 hover:text-forest-700 font-medium px-2">{t('nav.signIn')}</Link>
                <Link to="/register" className="btn-primary">{t('nav.getStarted')}</Link>
              </>
            )}
            <button onClick={() => setIsMenuOpen(!isMenuOpen)} className="md:hidden p-2 text-earth-600 hover:text-forest-700" aria-label={t('nav.menu')} aria-expanded={isMenuOpen}>
              {isMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
        {isMenuOpen && (
          <div className="md:hidden py-4 border-t border-beige-200">
            <div className="flex flex-col space-y-4" onClick={() => setIsMenuOpen(false)}>
              {links}
              {!user && <Link to="/login" className="text-earth-600 font-medium">{t('nav.signIn')}</Link>}
            </div>
            <LanguageSwitch className="mt-4" />
          </div>
        )}
      </div>
    </header>
  )
}
