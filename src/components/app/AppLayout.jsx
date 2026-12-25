import { NavLink, Outlet, Navigate, useLocation, Link } from 'react-router-dom'
import { LayoutDashboard, BookOpen, SmilePlus, Wind, Users, LogOut, LifeBuoy, Inbox, IdCard } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useT, LanguageSwitch } from '../../i18n'
import { Spinner } from './ui'

const CLIENT_NAV = [
  { to: '/dashboard', key: 'dashboard', icon: LayoutDashboard },
  { to: '/journal', key: 'journal', icon: BookOpen },
  { to: '/check-in', key: 'checkin', icon: SmilePlus },
  { to: '/toolbox', key: 'toolbox', icon: Wind },
  { to: '/therapists', key: 'findHelp', icon: Users },
]
const THERAPIST_NAV = [
  { to: '/therapist/requests', key: 'requests', icon: Inbox },
  { to: '/therapist/listing', key: 'listing', icon: IdCard },
]
const THERAPIST_PATHS = ['/therapist', '/profile', '/help']

export function Avatar({ user, size = 36 }) {
  const initials = (user?.name || '?').replace(/^Dr\.\s*/, '').split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()
  return (
    <div className="rounded-full flex items-center justify-center text-white font-semibold shrink-0"
      style={{ background: user?.avatar_color || '#2e7d2e', width: size, height: size, fontSize: size * 0.38 }}>
      {initials}
    </div>
  )
}

/** role: which account type may open these routes */
export default function AppLayout({ role = 'user' }) {
  const { user, loading, logout } = useAuth()
  const { t } = useT()
  const location = useLocation()
  if (loading) return <Spinner />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  const isTherapist = user.role === 'therapist'
  // Keep each account type in its own area
  if (role === 'user' && isTherapist && !THERAPIST_PATHS.some((p) => location.pathname.startsWith(p))) return <Navigate to="/therapist/requests" replace />
  if (role === 'therapist' && !isTherapist) return <Navigate to="/dashboard" replace />

  const nav = isTherapist ? THERAPIST_NAV : CLIENT_NAV
  const linkCls = ({ isActive }) =>
    `flex items-center gap-3 px-3 py-2.5 rounded-lg font-medium transition-colors
     ${isActive ? 'bg-forest-100 text-forest-900' : 'text-earth-700 hover:bg-beige-100 hover:text-forest-800'}`

  return (
    <div className="min-h-screen bg-gradient-to-br from-beige-50 via-white to-forest-50 md:flex">
      <aside className="hidden md:flex md:flex-col w-60 shrink-0 border-r border-beige-200 bg-white/80 backdrop-blur-sm sticky top-0 h-screen p-4">
        <Link to="/" className="flex items-center gap-2 px-2 mb-8 mt-2">
          <span className="text-2xl">🍃</span><span className="text-xl font-bold text-forest-800">GreenMind</span>
        </Link>
        <nav className="space-y-1 flex-1">
          {nav.map(({ to, key, icon: Icon }) => (
            <NavLink key={to} to={to} className={linkCls}><Icon size={18} />{t(`nav.${key}`)}</NavLink>
          ))}
        </nav>
        <NavLink to="/help" className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-amber-800 bg-amber-50 hover:bg-amber-100 font-medium mb-3">
          <LifeBuoy size={18} /> {t('nav.crisis')}
        </NavLink>
        <LanguageSwitch className="mb-3 self-start ml-2" />
        <div className="border-t border-beige-200 pt-3 flex items-center gap-2">
          <NavLink to="/profile" className="flex items-center gap-2 flex-1 min-w-0 p-1 rounded-lg hover:bg-beige-100">
            <Avatar user={user} size={32} />
            <span className="truncate text-sm font-medium text-forest-900">{user.name}</span>
          </NavLink>
          <button onClick={logout} className="p-2 text-earth-600 hover:text-forest-800" title={t('nav.signOut')} aria-label={t('nav.signOut')}><LogOut size={18} /></button>
        </div>
      </aside>

      <header className="md:hidden sticky top-0 z-40 bg-white/90 backdrop-blur-sm border-b border-beige-200 flex items-center justify-between px-4 h-14">
        <Link to="/" className="flex items-center gap-2"><span className="text-xl">🍃</span><span className="font-bold text-forest-800">GreenMind</span></Link>
        <div className="flex items-center gap-2">
          <LanguageSwitch />
          <NavLink to="/help" className="p-2 text-amber-700" aria-label={t('nav.crisis')}><LifeBuoy size={20} /></NavLink>
          <NavLink to="/profile" aria-label={t('nav.profile')}><Avatar user={user} size={30} /></NavLink>
        </div>
      </header>

      <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-10 py-6 md:py-10 pb-24 md:pb-10">
        <div className="max-w-6xl mx-auto"><Outlet /></div>
      </main>

      <nav className={`md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-beige-200 grid ${isTherapist ? 'grid-cols-2' : 'grid-cols-5'}`}>
        {nav.map(({ to, key, icon: Icon }) => (
          <NavLink key={to} to={to} className={({ isActive }) => `flex flex-col items-center py-2 text-[11px] ${isActive ? 'text-forest-700' : 'text-earth-600'}`}>
            <Icon size={20} /><span className="truncate max-w-full px-1">{t(`nav.${key}`)}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
