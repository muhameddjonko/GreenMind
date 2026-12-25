import { locale, getLang } from '../i18n'

export function todayStr(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Bosnian names are built in, because some browsers ship without Bosnian date data.
const BS = {
  months: ['januar', 'februar', 'mart', 'april', 'maj', 'juni', 'juli', 'august', 'septembar', 'oktobar', 'novembar', 'decembar'],
  monthsShort: ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'],
  days: ['nedjelja', 'ponedjeljak', 'utorak', 'srijeda', 'četvrtak', 'petak', 'subota'],
  daysShort: ['ned', 'pon', 'uto', 'sri', 'čet', 'pet', 'sub'],
}

function formatParts(d, opts) {
  if (getLang() !== 'bs') return d.toLocaleDateString(locale(), opts)
  const out = []
  if (opts.weekday) out.push((opts.weekday === 'long' ? BS.days : BS.daysShort)[d.getDay()] + ',')
  if (opts.day) out.push(`${d.getDate()}.`)
  if (opts.month) out.push(opts.month === 'long' ? BS.months[d.getMonth()] : BS.monthsShort[d.getMonth()])
  if (opts.year) out.push(`${d.getFullYear()}.`)
  return out.join(' ')
}

export function formatDate(dateStr, opts = { weekday: 'short', month: 'short', day: 'numeric' }) {
  if (!dateStr) return ''
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number)
  return formatParts(new Date(y, m - 1, d), opts)
}

/** Full timestamp, e.g. "22. 12. 2026. 23:45" / "22/12/2026, 23:45" */
export function formatDateTime(iso) {
  const d = new Date(iso)
  if (getLang() !== 'bs') return d.toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short' })
  return `${d.getDate()}. ${d.getMonth() + 1}. ${d.getFullYear()}. ${formatTime(iso)}`
}
export const formatTime = (iso) => {
  const d = new Date(iso)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** Weekday name for 0 (Sunday) … 6 (Saturday) in the current language. */
export function weekdayName(i, style = 'long') {
  if (getLang() === 'bs') return (style === 'long' ? BS.days : BS.daysShort)[i]
  return new Date(2024, 0, 7 + i).toLocaleDateString(locale(), { weekday: style }) // 7 Jan 2024 was a Sunday
}

export function monthYear(iso) {
  const d = new Date(iso)
  return getLang() === 'bs' ? `${BS.months[d.getMonth()]} ${d.getFullYear()}.` : d.toLocaleDateString(locale(), { month: 'long', year: 'numeric' })
}

export const MOODS = [
  { value: 1, emoji: '😞', color: '#b45309' },
  { value: 2, emoji: '😕', color: '#c9b388' },
  { value: 3, emoji: '😐', color: '#9c8262' },
  { value: 4, emoji: '🙂', color: '#4a9a4a' },
  { value: 5, emoji: '😄', color: '#1f5f1f' },
]
export const moodOf = (v) => MOODS.find((m) => m.value === Math.round(v))

export const EMOTIONS = [
  { key: 'joy', emoji: '😊' },
  { key: 'gratitude', emoji: '🙏' },
  { key: 'calm', emoji: '🌿' },
  { key: 'hope', emoji: '🌅' },
  { key: 'sadness', emoji: '💧' },
  { key: 'anxiety', emoji: '🌀' },
  { key: 'stress', emoji: '⚡' },
  { key: 'anger', emoji: '🔥' },
  { key: 'loneliness', emoji: '🌙' },
  { key: 'fatigue', emoji: '🔋' },
]
export const emojiFor = (k) => EMOTIONS.find((e) => e.key === k)?.emoji || '•'

export const SENTIMENT_STYLE = {
  positive: 'bg-forest-100 text-forest-800',
  negative: 'bg-amber-100 text-amber-800',
  mixed: 'bg-beige-200 text-earth-800',
  neutral: 'bg-beige-100 text-earth-700',
}
