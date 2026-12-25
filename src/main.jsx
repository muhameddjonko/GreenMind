import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom'
import App from './App.jsx'
import { AuthProvider } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import { LanguageProvider, useT } from './i18n'
import AppLayout from './components/app/AppLayout'
import Auth from './pages/Auth.jsx'
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'))
const JournalList = lazy(() => import('./pages/Journal.jsx').then((m) => ({ default: m.JournalList })))
const JournalEditor = lazy(() => import('./pages/Journal.jsx').then((m) => ({ default: m.JournalEditor })))
const CheckIn = lazy(() => import('./pages/CheckIn.jsx'))
const Toolbox = lazy(() => import('./pages/Toolbox.jsx'))
const Therapists = lazy(() => import('./pages/Therapists.jsx'))
const Profile = lazy(() => import('./pages/Profile.jsx'))
const TherapistRequests = lazy(() => import('./pages/TherapistArea.jsx').then((m) => ({ default: m.TherapistRequests })))
const TherapistListing = lazy(() => import('./pages/TherapistArea.jsx').then((m) => ({ default: m.TherapistListing })))
import Crisis from './pages/Crisis.jsx'
import { Spinner } from './components/app/ui'
import './index.css'

function NotFound() {
  const { t } = useT()
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-beige-50 text-center p-6">
      <div className="text-5xl">🍂</div>
      <h1 className="text-2xl font-bold text-forest-900">{t('common.pageMissing')}</h1>
      <Link to="/" className="btn-primary">{t('common.goHome')}</Link>
    </div>
  )
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <LanguageProvider>
      <AuthProvider>
        <ToastProvider>
          <Suspense fallback={<Spinner />}>
          <Routes>
            <Route path="/" element={<App />} />
            <Route path="/login" element={<Auth mode="login" />} />
            <Route path="/register" element={<Auth mode="register" />} />
            <Route path="/help" element={<Crisis />} />
            <Route element={<AppLayout />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/journal" element={<JournalList />} />
              <Route path="/journal/new" element={<JournalEditor />} />
              <Route path="/journal/:id" element={<JournalEditor />} />
              <Route path="/check-in" element={<CheckIn />} />
              <Route path="/toolbox" element={<Toolbox />} />
              <Route path="/therapists" element={<Therapists />} />
              <Route path="/profile" element={<Profile />} />
            </Route>
            <Route element={<AppLayout role="therapist" />}>
              <Route path="/therapist/requests" element={<TherapistRequests />} />
              <Route path="/therapist/listing" element={<TherapistListing />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
        </ToastProvider>
      </AuthProvider>
      </LanguageProvider>
    </BrowserRouter>
  </StrictMode>
)
