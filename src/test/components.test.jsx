import { describe, it, expect } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { mockFetch } from './setup'
import { LanguageProvider, LanguageSwitch } from '../i18n'
import { AuthProvider } from '../context/AuthContext'
import { MoodPicker, CrisisBanner } from '../components/app/ui'
import AppLayout from '../components/app/AppLayout'
import Auth from '../pages/Auth'
import { useState } from 'react'

const wrap = (ui, { path = '/' } = {}) => render(
  <MemoryRouter initialEntries={[path]}>
    <LanguageProvider><AuthProvider>{ui}</AuthProvider></LanguageProvider>
  </MemoryRouter>,
)

function Picker() {
  const [v, setV] = useState(null)
  return <><LanguageSwitch /><MoodPicker value={v} onChange={setV} /></>
}

describe('MoodPicker + language switch', () => {
  it('selects a mood and relabels when switching language', async () => {
    mockFetch({ 'GET /auth/me': [401, { code: 'not_signed_in' }] })
    localStorage.setItem('greenmind_lang', 'en')
    wrap(<Picker />)
    const good = screen.getByRole('radio', { name: /Good/ })
    await userEvent.click(good)
    expect(good).toHaveAttribute('aria-checked', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'Bosanski' }))
    expect(screen.getByRole('radio', { name: /Dobro/ })).toHaveAttribute('aria-checked', 'true')
  })
})

describe('CrisisBanner', () => {
  it('shows the Bosnian ambulance number and links to help', () => {
    mockFetch({ 'GET /auth/me': [401, {}] })
    wrap(<CrisisBanner />)
    expect(screen.getByRole('alert')).toHaveTextContent('124')
    expect(screen.getByRole('link')).toHaveAttribute('href', '/help')
  })
})

describe('Auth page', () => {
  it('shows a translated error for wrong credentials', async () => {
    localStorage.setItem('greenmind_lang', 'bs')
    mockFetch({ 'GET /auth/me': [401, {}], 'POST /auth/login': [401, { error: 'x', code: 'invalid_credentials' }] })
    wrap(<Routes><Route path="/login" element={<Auth mode="login" />} /></Routes>, { path: '/login' })
    await userEvent.type(await screen.findByLabelText('Email'), 'a@b.com')
    await userEvent.type(screen.getByLabelText('Lozinka'), 'wrongpass')
    await userEvent.click(screen.getByRole('button', { name: 'Prijavi se' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Email ili lozinka nisu tačni.')
  })

  it('asks therapists about their practice', async () => {
    localStorage.setItem('greenmind_lang', 'en')
    mockFetch({ 'GET /auth/me': [401, {}] })
    wrap(<Routes><Route path="/register" element={<Auth mode="register" />} /></Routes>, { path: '/register' })
    expect(screen.queryByLabelText('Main specialty')).not.toBeInTheDocument()
    await userEvent.click(await screen.findByRole('button', { name: /A therapist offering sessions/ }))
    expect(screen.getByLabelText('Main specialty')).toBeInTheDocument()
  })
})

describe('role-based areas', () => {
  it('sends a therapist from the client dashboard to their requests', async () => {
    mockFetch({ 'GET /auth/me': [200, { user: { id: 2, name: 'Dr. T', role: 'therapist', language: 'en' } }] })
    wrap(
      <Routes>
        <Route element={<AppLayout />}><Route path="/dashboard" element={<p>client dashboard</p>} /></Route>
        <Route element={<AppLayout role="therapist" />}><Route path="/therapist/requests" element={<p>therapist inbox</p>} /></Route>
      </Routes>,
      { path: '/dashboard' },
    )
    expect(await screen.findByText('therapist inbox')).toBeInTheDocument()
    expect(screen.queryByText('client dashboard')).not.toBeInTheDocument()
  })

  it('sends a signed-out visitor to the login page', async () => {
    mockFetch({ 'GET /auth/me': [401, {}] })
    wrap(
      <Routes>
        <Route element={<AppLayout />}><Route path="/journal" element={<p>journal</p>} /></Route>
        <Route path="/login" element={<p>login page</p>} />
      </Routes>,
      { path: '/journal' },
    )
    await waitFor(() => expect(screen.getByText('login page')).toBeInTheDocument())
  })
})
