import { useState } from 'react'
import { Download, KeyRound, Trash2, Save, LogOut, Loader2 } from 'lucide-react'
import { api } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { Avatar } from '../components/app/AppLayout'
import { PageHeader, Modal, useLoad } from '../components/app/ui'
import { todayStr, monthYear } from '../lib/constants'
import { useT, LanguageSwitch } from '../i18n'

const COLORS = ['#2e7d2e', '#4a9a4a', '#194519', '#7a5f42', '#9c8262', '#b69b6b', '#5d4632', '#0f766e']

export default function Profile() {
  const { t } = useT()
  const { user, setUser, logout } = useAuth()
  const toast = useToast()
  const [form, setForm] = useState({ name: user.name, bio: user.bio, avatar_color: user.avatar_color, weekly_goal: user.weekly_goal })
  const [pw, setPw] = useState({ current: '', next: '' })
  const [del, setDel] = useState({ open: false, password: '' })
  const [busy, setBusy] = useState('')
  const isTherapist = user.role === 'therapist'
  const { data: stats } = useLoad(() => (isTherapist ? Promise.resolve(null) : api.get('/stats', { today: todayStr(), days: 7 })), [isTherapist])

  const save = async (e) => {
    e.preventDefault(); setBusy('profile')
    try { const d = await api.patch('/account', form); setUser(d.user); toast(t('profile.updated')) }
    catch (err) { toast(err.message, 'error') } finally { setBusy('') }
  }
  const changePw = async (e) => {
    e.preventDefault(); setBusy('pw')
    try { await api.post('/account/password', pw); setPw({ current: '', next: '' }); toast(t('profile.changed')) }
    catch (err) { toast(err.message, 'error') } finally { setBusy('') }
  }
  const exportData = async () => {
    const data = await api.get('/account/export')
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: `greenmind-export-${todayStr()}.json` })
    a.click(); URL.revokeObjectURL(url)
  }
  const deleteAccount = async (e) => {
    e.preventDefault()
    try { await api.del('/account', { password: del.password }); logout() }
    catch (err) { toast(err.message, 'error') }
  }

  const input = 'w-full mt-1 px-4 py-2.5 border border-beige-300 rounded-lg focus:ring-2 focus:ring-forest-500 outline-none'
  const joined = monthYear(user.created_at)

  return (
    <>
      <PageHeader title={t('profile.title')}>
        <div className="flex items-center gap-2 text-sm text-earth-700">{t('lang.label')} <LanguageSwitch /></div>
      </PageHeader>
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="card text-center lg:row-span-2 h-fit">
          <div className="flex justify-center mb-4"><Avatar user={{ ...user, ...form }} size={96} /></div>
          <h2 className="text-xl font-bold text-forest-900">{form.name || user.name}</h2>
          <p className="text-earth-600 text-sm">{user.email}</p>
          {form.bio && <p className="text-earth-800 mt-3 text-sm">{form.bio}</p>}
          {!isTherapist && <div className="grid grid-cols-3 gap-2 mt-6 text-center">
            <div className="bg-forest-50 rounded-lg p-3"><p className="text-xl font-bold text-forest-900">{stats?.totals.entries ?? '–'}</p><p className="text-xs text-earth-600">{t('profile.entries')}</p></div>
            <div className="bg-earth-50 rounded-lg p-3"><p className="text-xl font-bold text-forest-900">{stats?.streaks.current ?? '–'}</p><p className="text-xs text-earth-600">{t('profile.streak')}</p></div>
            <div className="bg-beige-100 rounded-lg p-3"><p className="text-xl font-bold text-forest-900">{stats?.streaks.longest ?? '–'}</p><p className="text-xs text-earth-600">{t('profile.best')}</p></div>
          </div>}
          <p className="text-xs text-earth-600 mt-4">{t('profile.since', { d: joined })}</p>
          <button onClick={logout} className="mt-6 text-sm text-earth-700 hover:text-forest-900 inline-flex items-center gap-2"><LogOut size={16} />{t('nav.signOut')}</button>
        </div>

        <form onSubmit={save} className="card lg:col-span-2 space-y-4">
          <h2 className="text-lg font-bold text-forest-900">{t('profile.about')}</h2>
          <label className="block"><span className="text-sm font-medium text-forest-900">{t('auth.name')}</span>
            <input className={input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={60} /></label>
          <label className="block"><span className="text-sm font-medium text-forest-900">{t('auth.bio')}</span>
            <textarea className={input} rows={3} maxLength={500} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder={t('profile.bioPh')} /></label>
          <div>
            <span className="text-sm font-medium text-forest-900">{t('profile.color')}</span>
            <div className="flex gap-2 mt-2">{COLORS.map((c) => (
              <button type="button" key={c} onClick={() => setForm({ ...form, avatar_color: c })} aria-label={t('profile.colorLabel', { c })}
                className={`w-8 h-8 rounded-full ${form.avatar_color === c ? 'ring-2 ring-offset-2 ring-forest-700' : ''}`} style={{ background: c }} />))}
            </div>
          </div>
          {!isTherapist && <label className="block"><span className="text-sm font-medium text-forest-900">{t('profile.weeklyGoal', { n: form.weekly_goal })}</span>
            <input type="range" min={1} max={7} value={form.weekly_goal} onChange={(e) => setForm({ ...form, weekly_goal: Number(e.target.value) })} className="w-full accent-forest-600 mt-2" /></label>}
          <button disabled={busy === 'profile'} className="btn-primary flex items-center gap-2">{busy === 'profile' ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}Save changes</button>
        </form>

        <div className="lg:col-span-2 grid md:grid-cols-2 gap-6">
          <form onSubmit={changePw} className="card space-y-3">
            <h2 className="text-lg font-bold text-forest-900 flex items-center gap-2"><KeyRound size={18} />{t('profile.password')}</h2>
            <input type="password" className={input} placeholder={t('profile.current')} value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} required autoComplete="current-password" />
            <input type="password" className={input} placeholder={t('profile.newPw')} minLength={8} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} required autoComplete="new-password" />
            <button disabled={busy === 'pw'} className="btn-secondary">{t('profile.change')}</button>
          </form>
          <div className="card space-y-4">
            <h2 className="text-lg font-bold text-forest-900">{t('profile.data')}</h2>
            <p className="text-sm text-earth-700">{t('profile.dataText')}</p>
            <button onClick={exportData} className="btn-secondary flex items-center gap-2"><Download size={18} />{t('profile.export')}</button>
            <button onClick={() => setDel({ open: true, password: '' })} className="text-sm text-amber-700 hover:underline flex items-center gap-1"><Trash2 size={14} />{t('profile.deleteAccount')}</button>
          </div>
        </div>
      </div>

      <Modal open={del.open} onClose={() => setDel({ open: false, password: '' })} title={t('profile.deleteTitle')}>
        <form onSubmit={deleteAccount} className="space-y-4">
          <p className="text-earth-800">{t('profile.deleteText')}</p>
          <input type="password" className={input} placeholder={t('profile.deletePh')} value={del.password} onChange={(e) => setDel({ ...del, password: e.target.value })} required />
          <button className="w-full py-3 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-medium">{t('profile.deleteBtn')}</button>
        </form>
      </Modal>
    </>
  )
}
