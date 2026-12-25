import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Wind, Hand, ScanLine, Heart, Sparkles, ArrowLeft, Play, Pause, Check } from 'lucide-react'
import { api } from '../lib/api'
import { todayStr } from '../lib/constants'
import { useToast } from '../context/ToastContext'
import { useLoad, PageHeader, MoodPicker } from '../components/app/ui'
import { useT } from '../i18n'

const TOOLS = [
  { key: 'breathing', icon: Wind },
  { key: 'grounding', icon: Hand },
  { key: 'body_scan', icon: ScanLine },
  { key: 'self_compassion', icon: Heart },
  { key: 'gratitude', icon: Sparkles },
]

// [phase, seconds]
const PATTERNS = {
  box: [['in', 4], ['hold', 4], ['out', 4], ['hold', 4]],
  relax: [['in', 4], ['hold', 7], ['out', 8]],
  coherent: [['in', 5], ['out', 5]],
}
const BIG_NUMBERS = { grounding: [5, 4, 3, 2, 1], gratitude: [1, 2, 3] }

function Breathing({ onDone }) {
  const { t } = useT()
  const [pattern, setPattern] = useState('box')
  const [minutes, setMinutes] = useState(2)
  const [running, setRunning] = useState(false)
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setElapsed((e) => e + 0.1), 100)
    return () => clearInterval(timer)
  }, [running])

  const total = minutes * 60
  useEffect(() => { if (elapsed >= total && running) { setRunning(false); onDone(Math.round(total)) } }, [elapsed, total, running, onDone])

  const steps = PATTERNS[pattern]
  const cycle = steps.reduce((s, [, d]) => s + d, 0)
  let tt = elapsed % cycle, idx = 0
  while (tt >= steps[idx][1]) { tt -= steps[idx][1]; idx++ }
  const [phase, dur] = steps[idx]
  const progress = tt / dur
  const scale = phase === 'in' ? 0.55 + 0.45 * progress : phase === 'out' ? 1 - 0.45 * progress : steps[idx - 1]?.[0] === 'in' ? 1 : 0.55
  const remaining = Math.max(0, Math.ceil(total - elapsed))
  const started = running || elapsed > 0

  return (
    <div className="text-center space-y-8">
      {!started && (
        <div className="flex flex-wrap justify-center gap-3">
          <select value={pattern} onChange={(e) => setPattern(e.target.value)} className="border border-beige-300 rounded-lg px-3 py-2" aria-label={t('toolbox.pattern')}>
            {Object.keys(PATTERNS).map((k) => <option key={k} value={k}>{t(`toolbox.patterns.${k}`)}</option>)}
          </select>
          <select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className="border border-beige-300 rounded-lg px-3 py-2" aria-label={t('toolbox.duration')}>
            {[1, 2, 3, 5].map((m) => <option key={m} value={m}>{t('toolbox.minutes', { n: m })}</option>)}
          </select>
        </div>
      )}
      <div className="relative mx-auto w-64 h-64 flex items-center justify-center">
        <div className="absolute inset-0 rounded-full bg-forest-100" />
        <div className="absolute rounded-full bg-gradient-to-br from-forest-400 to-forest-600 shadow-lg"
          style={{ width: '100%', height: '100%', transform: `scale(${started ? scale : 0.55})`, transition: 'transform 120ms linear' }} />
        <div className="relative text-white" aria-live="polite">
          <p className="text-2xl font-semibold">{started ? t(`toolbox.phases.${phase}`) : t('toolbox.ready')}</p>
          {started && <p className="text-4xl font-bold mt-1">{Math.ceil(dur - tt)}</p>}
        </div>
      </div>
      <p className="text-earth-700">{t('toolbox.remaining', { t: `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}` })}</p>
      <div className="flex justify-center gap-3">
        <button onClick={() => setRunning(!running)} className="btn-primary flex items-center gap-2">
          {running ? <><Pause size={18} />{t('toolbox.pause')}</> : <><Play size={18} />{elapsed ? t('toolbox.resume') : t('toolbox.start')}</>}
        </button>
        {elapsed > 5 && <button onClick={() => { setRunning(false); onDone(Math.round(elapsed)) }} className="btn-secondary">{t('toolbox.finishEarly')}</button>}
      </div>
    </div>
  )
}

function Steps({ tool, onDone, withInputs }) {
  const { t } = useT()
  const steps = t(`toolbox.steps.${tool}`)
  const [i, setI] = useState(0)
  const [answers, setAnswers] = useState({})
  const start = useRef(Date.now())
  const s = steps[i]
  const big = BIG_NUMBERS[tool]?.[i]
  return (
    <div className="max-w-xl mx-auto space-y-6">
      <div className="flex gap-1.5">{steps.map((_, k) => <div key={k} className={`h-1.5 flex-1 rounded-full ${k <= i ? 'bg-forest-500' : 'bg-beige-200'}`} />)}</div>
      <div className="text-center space-y-3 py-4">
        {big && <p className="text-6xl font-bold text-forest-600">{big}</p>}
        <h3 className="text-2xl font-semibold text-forest-900">{s.title}</h3>
        <p className="text-earth-700 text-lg leading-relaxed">{s.text}</p>
      </div>
      {withInputs && (
        <textarea value={answers[i] || ''} onChange={(e) => setAnswers({ ...answers, [i]: e.target.value })} rows={2}
          placeholder={t('toolbox.writeOptional')} className="w-full p-3 border border-beige-300 rounded-lg outline-none focus:ring-2 focus:ring-forest-500" />
      )}
      <div className="flex justify-between">
        <button disabled={i === 0} onClick={() => setI(i - 1)} className="btn-secondary disabled:opacity-40">{t('common.back')}</button>
        {i < steps.length - 1
          ? <button onClick={() => setI(i + 1)} className="btn-primary">{t('common.next')}</button>
          : <button onClick={() => onDone(Math.round((Date.now() - start.current) / 1000), answers)} className="btn-primary flex items-center gap-2"><Check size={18} />{t('common.finish')}</button>}
      </div>
    </div>
  )
}

export default function Toolbox() {
  const { t } = useT()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const active = params.get('tool')
  const [stage, setStage] = useState('before') // before | doing | after | saved
  const [before, setBefore] = useState(null)
  const [after, setAfter] = useState(null)
  const [duration, setDuration] = useState(0)
  const [answers, setAnswers] = useState(null)
  const stats = useLoad(() => api.get('/toolbox/sessions'), [])

  const open = (key) => { setParams(key ? { tool: key } : {}); setStage('before'); setBefore(null); setAfter(null); setAnswers(null) }
  const finish = (secs, ans) => { setDuration(secs); setAnswers(ans || null); setStage('after') }

  const save = async () => {
    try {
      await api.post('/toolbox/sessions', { tool: active, duration_seconds: duration, mood_before: before, mood_after: after })
      const filled = answers && Object.values(answers).some((a) => a?.trim())
      if (active === 'gratitude' && filled) {
        const steps = t('toolbox.steps.gratitude')
        const content = steps.map((g, i) => answers[i]?.trim() && `${i + 1}. ${g.title}: ${answers[i].trim()}`).filter(Boolean).join('\n')
        await api.post('/entries', { title: t('toolbox.gratitudeTitle'), content, tags: ['gratitude'], mood: after, entry_date: todayStr() })
        toast(t('toolbox.loggedJournal'))
      } else toast(t('toolbox.logged'))
      setStage('saved')
      stats.reload()
    } catch (e) { toast(e.message, 'error') }
  }

  if (active && TOOLS.some((x) => x.key === active)) {
    const tool = TOOLS.find((x) => x.key === active)
    return (
      <>
        <button onClick={() => open(null)} className="flex items-center gap-2 text-earth-700 hover:text-forest-800 mb-6"><ArrowLeft size={18} />{t('toolbox.all')}</button>
        <div className="card max-w-3xl mx-auto py-10 px-6">
          <h1 className="text-2xl font-bold text-forest-900 text-center mb-8 flex items-center justify-center gap-2"><tool.icon className="text-forest-600" />{t(`tools.${active}.name`)}</h1>
          {stage === 'before' && (
            <div className="text-center space-y-6">
              <p className="text-earth-700">{t('toolbox.beforeQ')} <span className="text-earth-500">{t('common.optional')}</span></p>
              <div className="flex justify-center"><MoodPicker value={before} onChange={setBefore} /></div>
              <button onClick={() => setStage('doing')} className="btn-primary">{t('toolbox.begin')}</button>
            </div>
          )}
          {stage === 'doing' && (active === 'breathing'
            ? <Breathing onDone={finish} />
            : <Steps tool={active} onDone={finish} withInputs={active === 'gratitude'} />)}
          {stage === 'after' && (
            <div className="text-center space-y-6">
              <p className="text-xl font-semibold text-forest-900">{t('toolbox.afterQ')}</p>
              <div className="flex justify-center"><MoodPicker value={after} onChange={setAfter} /></div>
              {before && after && (
                <p className="text-earth-700">{after > before ? t('toolbox.lift', { a: t(`moods.${before}`).toLowerCase(), b: t(`moods.${after}`).toLowerCase() }) : t('toolbox.small')}</p>
              )}
              <button onClick={save} className="btn-primary">{t('toolbox.saveSession')}</button>
            </div>
          )}
          {stage === 'saved' && (
            <div className="text-center space-y-4">
              <Check size={44} className="mx-auto text-forest-600" />
              <p className="text-xl font-semibold text-forest-900">{t('toolbox.savedTitle')}</p>
              <div className="flex justify-center gap-3">
                <button onClick={() => open(active)} className="btn-secondary">{t('toolbox.again')}</button>
                <button onClick={() => open(null)} className="btn-primary">{t('toolbox.backTo')}</button>
              </div>
            </div>
          )}
        </div>
      </>
    )
  }

  const byTool = Object.fromEntries((stats.data?.summary || []).map((s) => [s.tool, s]))
  return (
    <>
      <PageHeader title={t('toolbox.title')} subtitle={t('toolbox.sub')} />
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {TOOLS.map((x) => {
          const s = byTool[x.key]
          return (
            <button key={x.key} onClick={() => open(x.key)} className="card text-left hover:shadow-md hover:border-forest-300 transition-all group">
              <div className="w-12 h-12 rounded-xl bg-forest-100 flex items-center justify-center mb-4 group-hover:bg-forest-200"><x.icon className="text-forest-700" /></div>
              <h3 className="text-lg font-bold text-forest-900">{t(`tools.${x.key}.name`)}</h3>
              <p className="text-earth-700 text-sm mt-1">{t(`tools.${x.key}.desc`)}</p>
              <div className="flex justify-between text-xs text-earth-600 mt-4">
                <span>{t(`tools.${x.key}.time`)}</span>
                {s && <span>{t('toolbox.done', { n: s.sessions })}{s.avg_lift > 0 ? ` · ${t('toolbox.avgLift', { n: s.avg_lift.toFixed(1) })}` : ''}</span>}
              </div>
            </button>
          )
        })}
      </div>
    </>
  )
}
