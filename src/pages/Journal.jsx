import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Search, Star, Plus, Shuffle, Sparkles, Save, Trash2, ArrowLeft, BookOpen, Loader2, X, Tag } from 'lucide-react'
import { api } from '../lib/api'
import { todayStr, formatDate, formatDateTime, moodOf, emojiFor, SENTIMENT_STYLE } from '../lib/constants'
import { useT } from '../i18n'
import { useToast } from '../context/ToastContext'
import { useLoad, Spinner, ErrorBox, PageHeader, MoodPicker, CrisisBanner, Empty } from '../components/app/ui'

const DRAFT_KEY = 'greenmind_draft'
const CATEGORIES = ['gratitude', 'reflection', 'anxiety', 'growth', 'self_compassion', 'relationships']

/* ------------------------------ List view ------------------------------ */
export function JournalList() {
  const { t } = useT()
  const [q, setQ] = useState('')
  const [query, setQuery] = useState('')
  const [favorite, setFavorite] = useState(false)
  const [sentiment, setSentiment] = useState('')
  const [tag, setTag] = useState('')
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const { data: tags } = useLoad(() => api.get('/entries/tags'), [])

  useEffect(() => { const timer = setTimeout(() => setQuery(q), 300); return () => clearTimeout(timer) }, [q])

  const load = async (offset = 0) => {
    setLoading(true)
    try {
      const d = await api.get('/entries', { q: query, favorite: favorite || undefined, sentiment, tag, limit: 20, offset })
      setItems((prev) => (offset ? [...prev, ...d.items] : d.items))
      setTotal(d.total)
      setError(null)
    } catch (e) { setError(e) } finally { setLoading(false) }
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(0) }, [query, favorite, sentiment, tag])

  const toggleFav = async (e, entry) => {
    e.preventDefault()
    const { entry: updated } = await api.patch(`/entries/${entry.id}`, { is_favorite: !entry.is_favorite })
    setItems((list) => list.map((x) => (x.id === entry.id ? updated : x)))
  }

  const pill = (active) => `px-3 py-1.5 rounded-full text-sm border capitalize ${active ? 'bg-forest-600 text-white border-forest-600' : 'bg-white border-beige-300 text-earth-700 hover:border-forest-400'}`

  return (
    <>
      <PageHeader title={t('journal.title')} subtitle={t('journal.count', { n: total })}>
        <Link to="/journal/new" className="btn-primary flex items-center gap-2"><Plus size={18} />{t('journal.newEntry')}</Link>
      </PageHeader>

      <div className="card mb-6 space-y-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-earth-500" size={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('journal.search')}
            className="w-full pl-10 pr-4 py-2.5 border border-beige-300 rounded-lg focus:ring-2 focus:ring-forest-500 outline-none" />
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <button className={pill(favorite)} onClick={() => setFavorite(!favorite)}><Star size={14} className="inline -mt-0.5" /> Favorites</button>
          {['positive', 'mixed', 'negative', 'neutral'].map((s) => (
            <button key={s} className={pill(sentiment === s)} onClick={() => setSentiment(sentiment === s ? '' : s)}>{s}</button>
          ))}
          {tags?.slice(0, 8).map((t) => (
            <button key={t.tag} className={pill(tag === t.tag).replace('capitalize', 'normal-case')} onClick={() => setTag(tag === t.tag ? '' : t.tag)}>#{t.tag}</button>
          ))}
        </div>
      </div>

      <ErrorBox error={error} onRetry={() => load(0)} />
      {loading && items.length === 0 ? <Spinner /> : items.length === 0 ? (
        <div className="card"><Empty icon={BookOpen} title={query || favorite || sentiment || tag ? t('journal.noMatch') : t('journal.empty')}
          text={t('journal.emptyText')}
          action={<Link to="/journal/new" className="btn-primary inline-block">{t('journal.writeFirst')}</Link>} /></div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {items.map((e) => (
            <Link key={e.id} to={`/journal/${e.id}`} className="card hover:shadow-md transition-shadow block">
              <div className="flex items-start justify-between gap-3 mb-2">
                <div className="min-w-0">
                  <p className="text-xs text-earth-600">{formatDate(e.entry_date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</p>
                  <h3 className="font-semibold text-forest-900 truncate">{e.title || t('journal.untitled')}</h3>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {e.mood && <span className="text-xl" title={t(`moods.${e.mood}`)}>{moodOf(e.mood).emoji}</span>}
                  <button onClick={(ev) => toggleFav(ev, e)} aria-label={e.is_favorite ? t('journal.unfavorite') : t('journal.favorite')}>
                    <Star size={18} className={e.is_favorite ? 'fill-amber-400 text-amber-400' : 'text-beige-400 hover:text-amber-400'} />
                  </button>
                </div>
              </div>
              <p className="text-sm text-earth-800 line-clamp-3">{e.content}</p>
              <div className="flex flex-wrap gap-1.5 mt-3">
                {e.sentiment_label && <span className={`text-xs px-2 py-0.5 rounded-full capitalize ${SENTIMENT_STYLE[e.sentiment_label]}`}>{t(`sentiment.${e.sentiment_label}`)}</span>}
                {e.emotions.slice(0, 3).map((x) => <span key={x} className="text-xs px-2 py-0.5 rounded-full bg-beige-100 text-earth-700 capitalize">{emojiFor(x)} {t(`emotions.${x}`)}</span>)}
                {e.tags.map((tg) => <span key={tg} className="text-xs px-2 py-0.5 rounded-full bg-forest-50 text-forest-700">#{tg}</span>)}
              </div>
            </Link>
          ))}
        </div>
      )}
      {items.length < total && (
        <div className="text-center mt-6">
          <button onClick={() => load(items.length)} disabled={loading} className="btn-secondary">{loading ? t('common.loading') : t('journal.loadMore')}</button>
        </div>
      )}
    </>
  )
}

/* ------------------------------ Editor ------------------------------ */
function TagInput({ value, onChange }) {
  const { t } = useT()
  const [text, setText] = useState('')
  const add = () => {
    const t = text.trim().toLowerCase().replace(/^#/, '')
    if (t && !value.includes(t) && value.length < 12) onChange([...value, t])
    setText('')
  }
  return (
    <div className="flex flex-wrap items-center gap-2 border border-beige-300 rounded-lg px-3 py-2 focus-within:ring-2 focus-within:ring-forest-500">
      <Tag size={16} className="text-earth-500" />
      {value.map((tg) => (
        <span key={tg} className="bg-forest-50 text-forest-800 text-sm px-2 py-0.5 rounded-full flex items-center gap-1">
          #{tg}<button type="button" onClick={() => onChange(value.filter((x) => x !== tg))} aria-label={t('journal.removeTag', { tag: tg })}><X size={12} /></button>
        </span>
      ))}
      <input value={text} onChange={(e) => setText(e.target.value)} maxLength={30}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add() } else if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1)) }}
        onBlur={add} placeholder={value.length ? '' : t('journal.tagsPh')} className="flex-1 min-w-[8rem] outline-none text-sm py-1" />
    </div>
  )
}

const EMPTY = { title: '', content: '', prompt: '', mood: null, tags: [], entry_date: todayStr(), is_favorite: false }

export function JournalEditor() {
  const { t, lang } = useT()
  const { id } = useParams()
  const isNew = !id
  const nav = useNavigate()
  const toast = useToast()
  const [form, setForm] = useState(null)
  const [error, setError] = useState(null)
  const [analysis, setAnalysis] = useState(null)
  const [busy, setBusy] = useState('')
  const [dirty, setDirty] = useState(false)
  const [category, setCategory] = useState('')
  const [showCrisis, setShowCrisis] = useState(true)
  const prompts = useRef([])
  const keepAnalysis = useRef(false)

  useEffect(() => {
    if (keepAnalysis.current) keepAnalysis.current = false
    else setAnalysis(null)
    if (isNew) {
      let draft = null
      try { draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null') } catch { /* ignore */ }
      setForm(draft ? { ...EMPTY, ...draft } : { ...EMPTY, entry_date: todayStr() })
      if (!draft?.prompt) api.get('/prompts/daily', { today: todayStr() }).then((p) => setForm((f) => ({ ...f, prompt: f.prompt || (lang === 'bs' && p.text_bs) || p.text }))).catch(() => {})
    } else {
      api.get(`/entries/${id}`)
        .then((e) => setForm({ ...e, prompt: e.prompt || '' }))
        .catch(setError)
    }
    api.get('/prompts').then((p) => { prompts.current = p }).catch(() => {})
  }, [id, isNew])

  // Keep an unsaved draft for new entries
  useEffect(() => {
    if (!isNew || !form || !dirty) return
    const t = setTimeout(() => { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(form)) } catch { /* ignore */ } }, 500)
    return () => clearTimeout(t)
  }, [form, isNew, dirty])

  // Warn before leaving with unsaved changes
  useEffect(() => {
    if (!dirty) return
    const h = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])

  if (error) return <ErrorBox error={error} />
  if (!form) return <Spinner />

  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setDirty(true) }
  const words = (form.content.trim().match(/\S+/g) || []).length

  const shuffle = (cat = category) => {
    const textOf = (p) => (lang === 'bs' && p.text_bs) || p.text
    const pool = prompts.current.filter((p) => (!cat || p.category === cat) && textOf(p) !== form.prompt)
    if (pool.length) set({ prompt: textOf(pool[Math.floor(Math.random() * pool.length)]) })
  }

  const reflect = async () => {
    setBusy('analyze')
    try { setAnalysis(await api.post('/entries/analyze', { content: form.content, language: lang })); setShowCrisis(true) }
    catch (e) { toast(e.message, 'error') } finally { setBusy('') }
  }

  const save = async () => {
    setBusy('save')
    try {
      const body = { title: form.title, content: form.content, prompt: form.prompt, mood: form.mood, tags: form.tags, entry_date: form.entry_date, is_favorite: form.is_favorite, language: lang }
      const res = isNew ? await api.post('/entries', body) : await api.patch(`/entries/${id}`, body)
      setDirty(false)
      try { if (isNew) localStorage.removeItem(DRAFT_KEY) } catch { /* ignore */ }
      if (res.analysis) setAnalysis((a) => a || res.analysis)
      if (isNew) keepAnalysis.current = true
      toast(isNew ? t('journal.saved') : t('journal.changesSaved'))
      if (isNew) nav(`/journal/${res.entry.id}`, { replace: true })
      else setForm({ ...res.entry, prompt: res.entry.prompt || '' })
    } catch (e) { toast(e.message, 'error') } finally { setBusy('') }
  }

  const remove = async () => {
    if (!confirm(t('journal.deleteConfirm'))) return
    await api.del(`/entries/${id}`)
    setDirty(false)
    toast(t('journal.deleted'))
    nav('/journal')
  }

  const discardDraft = () => {
    try { localStorage.removeItem(DRAFT_KEY) } catch { /* ignore */ }
    setForm({ ...EMPTY, entry_date: todayStr() }); setDirty(false); setAnalysis(null)
  }

  return (
    <>
      <div className="flex items-center justify-between mb-6">
        <Link to="/journal" className="flex items-center gap-2 text-earth-700 hover:text-forest-800"><ArrowLeft size={18} />{t('journal.allEntries')}</Link>
        <div className="flex items-center gap-2">
          {isNew && dirty && <button onClick={discardDraft} className="text-sm text-earth-600 hover:text-amber-700 mr-2">{t('journal.discardDraft')}</button>}
          <button onClick={() => set({ is_favorite: !form.is_favorite })} className="p-2" aria-label={t('journal.favorite')} aria-pressed={!!form.is_favorite}>
            <Star size={20} className={form.is_favorite ? 'fill-amber-400 text-amber-400' : 'text-earth-400'} />
          </button>
          {!isNew && <button onClick={remove} className="p-2 text-earth-500 hover:text-amber-700" aria-label={t('journal.deleteEntry')}><Trash2 size={20} /></button>}
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5">
          <div className="card space-y-5">
            <div className="bg-forest-50 p-4 rounded-xl border border-forest-200">
              <div className="flex items-center justify-between gap-2 mb-2">
                <h3 className="font-semibold text-forest-800 text-sm">{t('journal.prompt')}</h3>
                <div className="flex items-center gap-2">
                  <select value={category} onChange={(e) => { setCategory(e.target.value); shuffle(e.target.value) }}
                    className="text-xs bg-white border border-forest-200 rounded-md px-2 py-1 text-forest-800" aria-label={t('journal.category')}>
                    <option value="">{t('journal.anyTopic')}</option>
                    {CATEGORIES.map((k) => <option key={k} value={k}>{t(`journal.categories.${k}`)}</option>)}
                  </select>
                  <button onClick={() => shuffle()} className="text-forest-700 hover:text-forest-900 p-1" title={t('journal.anotherPrompt')} aria-label={t('journal.anotherPrompt')}><Shuffle size={16} /></button>
                  {form.prompt && <button onClick={() => set({ prompt: '' })} className="text-forest-700 p-1" aria-label={t('journal.noPrompt')}><X size={16} /></button>}
                </div>
              </div>
              <p className="text-forest-800">{form.prompt || <span className="italic text-forest-600">{t('journal.freeWriting')}</span>}</p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder={t('journal.titlePh')} maxLength={120}
                className="flex-1 text-xl font-semibold text-forest-900 px-1 py-2 border-b-2 border-beige-200 focus:border-forest-500 outline-none bg-transparent" />
              <input type="date" value={form.entry_date} max={todayStr()} onChange={(e) => set({ entry_date: e.target.value })}
                className="border border-beige-300 rounded-lg px-3 py-2 text-earth-800" aria-label={t('journal.date')} />
            </div>

            <textarea value={form.content} onChange={(e) => set({ content: e.target.value })} placeholder={t('journal.placeholder')}
              className="w-full h-80 p-4 border border-beige-300 rounded-xl focus:ring-2 focus:ring-forest-500 focus:border-transparent resize-y outline-none leading-relaxed" />

            <div>
              <p className="text-sm font-medium text-forest-900 mb-2">{t('journal.howFeel')}</p>
              <MoodPicker value={form.mood} onChange={(mood) => set({ mood })} />
            </div>
            <TagInput value={form.tags} onChange={(tags) => set({ tags })} />

            <div className="flex flex-wrap justify-between items-center gap-3 pt-2">
              <span className="text-sm text-earth-600">{t('journal.counts', { w: words, c: form.content.length })}{dirty && t('journal.unsaved')}</span>
              <div className="flex gap-3">
                <button onClick={reflect} disabled={!form.content.trim() || !!busy}
                  className="bg-earth-600 text-white px-5 py-2.5 rounded-lg hover:bg-earth-700 disabled:opacity-50 flex items-center gap-2">
                  {busy === 'analyze' ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}{t('journal.reflect')}
                </button>
                <button onClick={save} disabled={!form.content.trim() || !!busy}
                  className="bg-forest-600 text-white px-5 py-2.5 rounded-lg hover:bg-forest-700 disabled:opacity-50 flex items-center gap-2">
                  {busy === 'save' ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}{t('common.save')}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-5">
          {analysis?.crisis && showCrisis && <CrisisBanner onClose={() => setShowCrisis(false)} />}
          <div className="card">
            <h2 className="font-bold text-forest-900 flex items-center gap-2 mb-3"><Sparkles size={18} className="text-earth-600" />{t('journal.reflection')}</h2>
            {!analysis ? (
              <p className="text-sm text-earth-600">{t('journal.reflectHint')}</p>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <span className={`text-sm px-3 py-1 rounded-full capitalize font-medium ${SENTIMENT_STYLE[analysis.label]}`}>{t(`sentiment.${analysis.label}`)}</span>
                  <div className="flex-1 h-2 bg-gradient-to-r from-amber-300 via-beige-200 to-forest-400 rounded-full relative" title={t('journal.tone', { n: analysis.score })}>
                    <span className="absolute -top-1 w-4 h-4 bg-white border-2 border-forest-800 rounded-full" style={{ left: `calc(${((analysis.score + 1) / 2) * 100}% - 8px)` }} />
                  </div>
                </div>
                {analysis.emotions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {analysis.emotions.map((x) => <span key={x} className="text-xs px-2 py-1 rounded-full bg-beige-100 text-earth-800 capitalize">{emojiFor(x)} {t(`emotions.${x}`)}</span>)}
                  </div>
                )}
                <p className="text-earth-800 leading-relaxed">{analysis.insight}</p>
                {!analysis.crisis && analysis.suggestion && (
                  <Link to={`/toolbox?tool=${analysis.suggestion.tool}`} className="block bg-forest-50 border border-forest-200 rounded-lg p-3 text-sm text-forest-800 hover:bg-forest-100">
                    {t('journal.tryTool')} <strong>{t(`tools.${analysis.suggestion.tool}.name`)}</strong> →
                  </Link>
                )}
                <p className="text-xs text-earth-500">{analysis.source === 'ai' ? t('journal.aiNote') : t('journal.localNote')} {t('journal.notDiagnosis')}</p>
              </div>
            )}
          </div>
          {!isNew && (
            <div className="card text-sm text-earth-700 space-y-1">
              <p>{t('journal.created', { d: formatDateTime(form.created_at) })}</p>
              {form.updated_at !== form.created_at && <p>{t('journal.edited', { d: formatDateTime(form.updated_at) })}</p>}
            </div>
          )}
        </div>
      </div>
    </>
  )
}
