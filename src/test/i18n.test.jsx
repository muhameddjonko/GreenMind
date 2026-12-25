import { describe, it, expect } from 'vitest'
import en from '../i18n/en'
import bs from '../i18n/bs'
import { translate } from '../i18n'

// Every key (and array length) in English must exist in Bosnian, and the reverse
function shape(obj, prefix = '') {
  return Object.entries(obj).flatMap(([k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k
    if (Array.isArray(v)) return [`${key}[${v.length}]`]
    if (v && typeof v === 'object') return shape(v, key)
    return [key]
  })
}

describe('translations', () => {
  it('Bosnian and English have the same keys', () => {
    const plural = (k) => /\.(one|few|other)$/.test(k)
    expect(shape(bs).filter((k) => !plural(k)).sort()).toEqual(shape(en).filter((k) => !plural(k)).sort())
  })

  it('fills placeholders', () => {
    expect(translate('dashboard.greet', { greet: 'Hi', name: 'Ana' }, 'en')).toBe('Hi, Ana')
  })

  it('uses Bosnian plural forms', () => {
    expect(translate('journal.count', { n: 1 }, 'bs')).toBe('1 zapis')
    expect(translate('journal.count', { n: 3 }, 'bs')).toBe('3 zapisa')
    expect(translate('toolbox.minutes', { n: 2 }, 'bs')).toBe('2 minute')
    expect(translate('toolbox.minutes', { n: 5 }, 'bs')).toBe('5 minuta')
    expect(translate('journal.count', { n: 1 }, 'en')).toBe('1 entry')
  })

  it('falls back to the key when missing', () => {
    expect(translate('nope.missing', {}, 'bs')).toBe('nope.missing')
  })
})

describe('Bosnian dates', () => {
  it('formats without relying on browser locale data', async () => {
    const { formatDate, weekdayName } = await import('../lib/constants')
    const i18n = await import('../i18n')
    localStorage.setItem('greenmind_lang', 'bs')
    const { render } = await import('@testing-library/react')
    render(<i18n.LanguageProvider><span /></i18n.LanguageProvider>)
    expect(formatDate('2026-12-24', { weekday: 'long', month: 'long', day: 'numeric' })).toBe('četvrtak, 24. decembar')
    expect(weekdayName(1, 'short')).toBe('pon')
  })
})
