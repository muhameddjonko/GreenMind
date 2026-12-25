// Emotional-tone analysis for journal entries.
// 1) If OPENAI_API_KEY is set, an AI model reads the whole entry and returns structured results.
// 2) Otherwise (or if the AI call fails) a local analyzer runs: English + Bosnian/Croatian/Serbian
//    word lists with negation, intensifiers, "but" weighting and common phrases.
// Crisis language is always checked locally first, and those entries are never sent to the AI.

export const EMOTIONS = ['joy', 'gratitude', 'calm', 'hope', 'sadness', 'anxiety', 'anger', 'stress', 'loneliness', 'fatigue']
const POSITIVE = new Set(['joy', 'gratitude', 'calm', 'hope'])

// Words ending in * match as prefixes (useful for Bosnian word endings: sretan/sretna/sretni…)
const LEXICON = {
  joy: ['happy', 'joy', 'joyful', 'glad', 'excited', 'fun', 'great', 'wonderful', 'amazing', 'delighted', 'smiled', 'smile', 'laughed', 'laugh', 'proud', 'loved', 'awesome', 'fantastic', 'good', 'nice',
    'sret*', 'srec*', 'sreć*', 'radost*', 'veseo', 'vesel*', 'uzbuđen*', 'uzbuden*', 'super', 'odlič*', 'odlic*', 'divn*', 'ponos*', 'smija*', 'nasmija*', 'dobro', 'lijep*', 'zabav*'],
  gratitude: ['grateful', 'thankful', 'thanks', 'appreciate', 'appreciated', 'blessed', 'lucky', 'gratitude',
    'zahval*', 'hvala', 'cijenim', 'cijenio', 'cijenila', 'blagoslov*'],
  calm: ['calm', 'peaceful', 'peace', 'relaxed', 'rested', 'serene', 'content', 'quiet', 'centered', 'balanced', 'safe',
    'mir', 'miran', 'mirn*', 'smiren*', 'opušten*', 'opusten*', 'odmor*', 'spokoj*', 'staložen*'],
  hope: ['hope', 'hopeful', 'optimistic', 'motivated', 'inspired', 'progress', 'better', 'confident', 'determined',
    'nada', 'nadu', 'nadam*', 'nadanj*', 'motivisan*', 'motivira*', 'inspir*', 'napred*', 'bolje', 'samopouzdan*'],
  sadness: ['sad', 'unhappy', 'depressed', 'cry', 'cried', 'crying', 'tears', 'miss', 'missing', 'hurt', 'heartbroken', 'empty', 'hopeless', 'grief', 'lost', 'lonely',
    'tuž*', 'tuz*', 'nesret*', 'depres*', 'plak*', 'suz*', 'nedostaj*', 'povrijeđ*', 'prazno', 'praznina', 'prazan', 'beznad*', 'tug*'],
  anxiety: ['anxious', 'anxiety', 'worried', 'worry', 'nervous', 'panic', 'scared', 'afraid', 'fear', 'uneasy', 'overthinking', 'restless', 'tense',
    'anksi*', 'zabrinut*', 'brin*', 'brine*', 'nervoz*', 'panik*', 'uplaš*', 'uplas*', 'strah*', 'napet*', 'nemir*'],
  anger: ['angry', 'mad', 'furious', 'annoyed', 'irritated', 'frustrated', 'frustrating', 'resent', 'hate', 'rage', 'unfair',
    'ljut*', 'bijes*', 'iznervir*', 'iritir*', 'frustr*', 'mrzim', 'nepravedn*'],
  stress: ['stressed', 'stress', 'stressful', 'overwhelmed', 'pressure', 'deadline', 'deadlines', 'busy', 'exhausting', 'burnout',
    'stres*', 'pritis*', 'rok*', 'zatrpan*', 'preopterećen*', 'iscrpljuj*'],
  loneliness: ['lonely', 'alone', 'isolated', 'ignored', 'nobody', 'disconnected',
    'usaml*', 'osamljen*', 'izolov*', 'ignoris*', 'niko'],
  fatigue: ['tired', 'exhausted', 'drained', 'sleepy', 'fatigue', 'insomnia',
    'umor*', 'iscrplj*', 'pospan*', 'nesanic*', 'iscijeđ*'],
}

// Multi-word phrases checked before single words. weight < 0 cancels / reverses.
const PHRASES = [
  ['good enough', null], ['not bad', ['joy', 0.5]], ['feel good', ['joy', 1]], ['feel better', ['hope', 1]],
  ['too much', ['stress', 1]], ['left out', ['loneliness', 1]], ['worn out', ['fatigue', 1]], ['no energy', ['fatigue', 1]],
  ['looking forward', ['hope', 1]], ['feeling down', ['sadness', 1]], ['feel down', ['sadness', 1]], ['felt down', ['sadness', 1]], ['let me down', ['sadness', 1]],
  ['nije loše', ['joy', 0.5]], ['nije lose', ['joy', 0.5]], ['previše', ['stress', 0.5]], ['nemam snage', ['fatigue', 1]],
  ['jedva čekam', ['hope', 1]], ['bez energije', ['fatigue', 1]],
]

const NEGATORS = new Set(['not', 'no', 'never', "don't", 'dont', "didn't", 'didnt', "isn't", 'isnt', "wasn't", 'wasnt', 'hardly', 'barely', "can't", 'cant', 'without', 'nor',
  'ne', 'nisam', 'nije', 'nisu', 'nismo', 'nikad', 'nikada', 'bez', 'nimalo', 'nemam'])
const INTENSIFIERS = new Set(['very', 'so', 'really', 'extremely', 'totally', 'incredibly', 'veoma', 'jako', 'baš', 'bas', 'stvarno', 'previše', 'mnogo', 'užasno', 'uzasno'])
const CONTRAST = new Set(['but', 'however', 'although', 'ali', 'međutim', 'medjutim', 'mada', 'iako'])

const CRISIS_PATTERNS = [
  /\b(kill|killing|hurt|hurting|harm|harming)\s+(myself|me)\b/i,
  /\bsuicid(e|al)\b/i,
  /\bend(ing)?\s+(my\s+life|it\s+all)\b/i,
  /\bwant(ed)?\s+to\s+die\b/i,
  /\b(no|nothing)\s+(reason|point)\s+(to|in)\s+(live|living|going on)\b/i,
  /\bself[-\s]?harm\b/i,
  /\bbetter\s+off\s+(dead|without\s+me)\b/i,
  /\bcan'?t\s+go\s+on\b/i,
  // Bosnian / Croatian / Serbian
  /\bubi(ti|t\s*ć?u|jem)\s+se\b/i,
  /\bsamoubi/i,
  /\bsamoozlje|\bsamopovre/i,
  /\b(želim|zelim|hoću|hocu)\s+(da\s+)?umr/i,
  /\bne\s+(želim|zelim|mogu)\s+(više\s+|vise\s+)?(da\s+)?živ/i,
  /\bnema\s+smisla\s+(da\s+)?živ/i,
  /\bbolje\s+(bi\s+)?(im\s+)?(bilo\s+)?bez\s+mene\b/i,
  /\b(povrijed|povred|ozlijed)\w*\s+(sebe|se)\b/i,
]

const SUGGESTIONS = {
  anxiety: 'breathing', stress: 'breathing', anger: 'grounding', sadness: 'self_compassion',
  loneliness: 'self_compassion', fatigue: 'body_scan',
}

const INSIGHTS = {
  en: {
    joy: 'There is real lightness in what you wrote. Noticing what made today good helps you find your way back to it.',
    gratitude: 'Your writing is full of appreciation. Gratitude practice is one of the most reliable ways to lift mood over time.',
    calm: 'You sound settled and grounded. It may help to note what created this calm so you can return to it.',
    hope: 'You are looking forward, not just back. That sense of direction is a strength worth building on.',
    sadness: 'It sounds like you are carrying something heavy. Being honest about sadness on the page is a meaningful first step.',
    anxiety: 'Your thoughts seem to be racing ahead. Try separating what is in your control from what is not.',
    anger: 'Something felt unfair or frustrating. Anger often points to a boundary or need that matters to you.',
    stress: 'You have a lot on your plate. Breaking things into one next small step can make it feel more manageable.',
    loneliness: 'Feeling disconnected is hard. Even a small reach-out to someone you trust can help.',
    fatigue: 'You sound depleted. Rest is not a reward to earn; it is part of staying well.',
    mixed: 'You are holding more than one feeling at once, and that is completely normal. Both sides of what you wrote matter.',
    neutral: 'Thanks for taking a moment to reflect. Regular check-ins like this make patterns easier to see over time.',
  },
  bs: {
    joy: 'U tvom pisanju ima prave lakoće. Kad primijetiš šta je dan učinilo dobrim, lakše ćeš se tome vraćati.',
    gratitude: 'Tvoje pisanje je puno zahvalnosti. Vježbanje zahvalnosti je jedan od najpouzdanijih načina da se raspoloženje vremenom popravi.',
    calm: 'Zvučiš smireno i prizemljeno. Možda pomogne da zapišeš šta je stvorilo ovaj mir, da mu se možeš vratiti.',
    hope: 'Gledaš naprijed, ne samo unazad. Taj osjećaj smjera je snaga na kojoj vrijedi graditi.',
    sadness: 'Zvuči kao da nosiš nešto teško. Iskreno zapisati tugu je važan prvi korak.',
    anxiety: 'Misli kao da ti jure unaprijed. Pokušaj odvojiti ono što je pod tvojom kontrolom od onoga što nije.',
    anger: 'Nešto ti se činilo nepravednim ili frustrirajućim. Ljutnja često ukazuje na granicu ili potrebu koja ti je važna.',
    stress: 'Imaš puno toga na tanjiru. Kad sve razložiš na jedan sljedeći mali korak, lakše je izaći na kraj.',
    loneliness: 'Osjećaj odvojenosti je težak. I mala poruka nekome kome vjeruješ može pomoći.',
    fatigue: 'Zvučiš iscrpljeno. Odmor nije nagrada koju treba zaslužiti, nego dio brige o sebi.',
    mixed: 'U sebi nosiš više osjećaja odjednom, i to je sasvim normalno. Obje strane onoga što si napisao/la su važne.',
    neutral: 'Hvala što si odvojio/la trenutak za razmišljanje. Redovno bilježenje olakšava uočavanje obrazaca.',
  },
}

const normalize = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}'\s-]/gu, ' ').replace(/\s+/g, ' ').trim()
const tokenize = (text) => normalize(text).split(' ').filter(Boolean)

export function wordCount(text) {
  return (text.trim().match(/\S+/g) || []).length
}

export function detectCrisis(text) {
  return CRISIS_PATTERNS.some((re) => re.test(text))
}

const MATCHERS = Object.entries(LEXICON).flatMap(([emotion, words]) =>
  words.map((w) => (w.endsWith('*') ? { emotion, prefix: w.slice(0, -1) } : { emotion, word: w })))

function emotionOf(token) {
  for (const m of MATCHERS) if (m.word ? token === m.word : token.startsWith(m.prefix) && token.length - m.prefix.length <= 6) return m.emotion
  return null
}

function suggestionFor(top, label) {
  const tool = SUGGESTIONS[top] || (label === 'positive' ? 'gratitude' : 'breathing')
  return { tool }
}

/** Local analysis (no network). */
export function analyzeText(text, { language = 'en' } = {}) {
  let norm = ' ' + normalize(text) + ' '
  const counts = {}
  const add = (e, n) => { counts[e] = (counts[e] || 0) + n }

  // phrases first, then blank them out so their words aren't counted again
  for (const [phrase, effect] of PHRASES) {
    const needle = ' ' + phrase + ' '
    while (norm.includes(needle)) {
      if (effect) add(effect[0], effect[1])
      norm = norm.replace(needle, ' _ ')
    }
  }

  const tokens = norm.trim().split(' ').filter(Boolean)
  const contrastAt = tokens.findIndex((t) => CONTRAST.has(t))
  tokens.forEach((t, i) => {
    const e = emotionOf(t)
    if (!e) return
    let w = 1
    if (INTENSIFIERS.has(tokens[i - 1])) w *= 1.5
    if (contrastAt >= 0) w *= i > contrastAt ? 1.3 : 0.7 // what comes after "but" usually matters more
    const negated = [tokens[i - 1], tokens[i - 2], tokens[i - 3]].some((x) => NEGATORS.has(x))
    if (!negated) return add(e, w)
    // "not happy" leans sad, "not worried" leans calm
    if (POSITIVE.has(e)) add('sadness', 0.5 * w)
    else add('calm', 0.5 * w)
  })

  let pos = 0, neg = 0
  for (const [e, n] of Object.entries(counts)) (POSITIVE.has(e) ? (pos += n) : (neg += n))
  const total = pos + neg
  const score = total === 0 ? 0 : Math.max(-1, Math.min(1, (pos - neg) / Math.sqrt(total + 2)))

  let label = 'neutral'
  if (total > 0) {
    if (pos >= 1 && neg >= 1 && Math.abs(pos - neg) / total < 0.3) label = 'mixed'
    else if (score > 0.15) label = 'positive'
    else if (score < -0.15) label = 'negative'
  }

  const emotions = Object.entries(counts).filter(([, n]) => n >= 0.9).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([e]) => e)
  const top = label === 'mixed' ? 'mixed' : emotions[0] || 'neutral'
  const lang = language === 'bs' ? 'bs' : 'en'

  return {
    score: Math.round(score * 100) / 100,
    label,
    emotions,
    insight: INSIGHTS[lang][top],
    suggestion: suggestionFor(emotions[0], label),
    crisis: detectCrisis(text),
    wordCount: wordCount(text),
    source: 'local',
  }
}

/** Full analysis: AI when configured, local otherwise. Never throws. */
export async function analyze(text, { language = 'en', fetchImpl = globalThis.fetch } = {}) {
  const local = analyzeText(text, { language })
  const key = process.env.OPENAI_API_KEY
  if (!key || local.crisis) return local // crisis entries stay on the server, with the support banner
  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 10000)
    const res = await fetchImpl('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        temperature: 0.3,
        max_tokens: 250,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: `You are a warm journaling companion, not a therapist. Read the journal entry (it may be in English or Bosnian/Croatian/Serbian) and reply with JSON only:
{"label": "positive"|"negative"|"mixed"|"neutral", "score": number from -1 to 1, "emotions": up to 4 of [${EMOTIONS.join(', ')}], most present first, "insight": "2-3 sentences, under 60 words, reflecting the emotional tone back and offering one gentle, practical suggestion. No diagnosis.", "crisis": true if the writer may be at risk of harming themselves}
Write the insight in ${language === 'bs' ? 'Bosnian (ijekavian)' : 'English'}.`,
          },
          { role: 'user', content: text.slice(0, 6000) },
        ],
      }),
    })
    clearTimeout(timer)
    if (!res.ok) return local
    const data = await res.json()
    const out = JSON.parse(data?.choices?.[0]?.message?.content || '{}')
    const label = ['positive', 'negative', 'mixed', 'neutral'].includes(out.label) ? out.label : local.label
    const emotions = Array.isArray(out.emotions) ? out.emotions.filter((e) => EMOTIONS.includes(e)).slice(0, 4) : local.emotions
    const score = Number.isFinite(out.score) ? Math.max(-1, Math.min(1, Math.round(out.score * 100) / 100)) : local.score
    return {
      ...local,
      label,
      score,
      emotions,
      insight: typeof out.insight === 'string' && out.insight.trim() ? out.insight.trim().slice(0, 600) : local.insight,
      suggestion: suggestionFor(emotions[0], label),
      crisis: local.crisis || out.crisis === true,
      source: 'ai',
    }
  } catch {
    return local
  }
}
