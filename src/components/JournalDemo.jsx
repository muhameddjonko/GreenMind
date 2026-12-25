import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Send, Activity, Loader2 } from 'lucide-react'
import { api } from '../lib/api'
import { emojiFor, SENTIMENT_STYLE } from '../lib/constants'
import { CrisisBanner } from './app/ui'
import { useT } from '../i18n'

export default function JournalDemo() {
  const { t, lang } = useT()
  const [entry, setEntry] = useState('')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const handleAnalyze = async () => {
    if (!entry.trim()) return
    setBusy(true); setError('')
    try { setResult(await api.post('/analyze-demo', { content: entry, language: lang })) }
    catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  return (
    <section id="journal" className="py-20 px-4 sm:px-6 lg:px-8 bg-beige-50">
      <div className="max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-2 gap-12 items-start">
          <div>
            <h2 className="text-3xl lg:text-5xl font-bold text-forest-900 mb-6">
              {t('landing.demoA')}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-forest-600 to-earth-600">{t('landing.demoB')}</span>
            </h2>
            <p className="text-xl text-earth-700 mb-8">{t('landing.demoText')}</p>
            <div className="space-y-6">
              <div className="bg-forest-50 p-6 rounded-xl border border-forest-200">
                <h3 className="font-semibold text-forest-900 mb-2">{t('landing.promptTitle')}</h3>
                <p className="text-forest-800">{t('landing.prompt')}</p>
              </div>
              {result?.crisis && <CrisisBanner />}
              {result && (
                <div className="bg-white border border-earth-200 p-6 rounded-xl space-y-3">
                  <div className="flex items-center gap-2">
                    <Activity className="text-earth-600" size={20} />
                    <span className="font-semibold text-earth-800">{t('journal.reflection')}</span>
                    <span className={`ml-auto text-xs px-2.5 py-1 rounded-full capitalize ${SENTIMENT_STYLE[result.label]}`}>{t(`sentiment.${result.label}`)}</span>
                  </div>
                  {result.emotions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">{result.emotions.map((e) => <span key={e} className="text-xs px-2 py-1 bg-beige-100 rounded-full capitalize">{emojiFor(e)} {t(`emotions.${e}`)}</span>)}</div>
                  )}
                  <p className="text-earth-700">{result.insight}</p>
                  <Link to="/register" className="inline-block text-forest-700 font-semibold text-sm">{t('landing.saveCta')}</Link>
                </div>
              )}
              {error && <p className="text-amber-800 text-sm">{error}</p>}
            </div>
          </div>

          <div className="bg-white p-8 rounded-2xl shadow-lg border border-beige-200">
            <textarea value={entry} onChange={(e) => setEntry(e.target.value)} maxLength={2000} placeholder={t('landing.demoPh')}
              className="w-full h-64 p-4 border border-beige-300 rounded-lg focus:ring-2 focus:ring-forest-500 focus:border-transparent resize-none outline-none" />
            <div className="flex justify-between items-center mt-4">
              <span className="text-sm text-earth-600">{entry.length} / 2000</span>
              <button onClick={handleAnalyze} disabled={!entry.trim() || busy}
                className="bg-forest-600 text-white px-6 py-2 rounded-lg hover:bg-forest-700 disabled:bg-earth-300 flex items-center space-x-2">
                {busy ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                <span>{t('journal.reflect')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
