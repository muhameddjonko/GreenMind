import { Router } from 'express'
import db, { parseJson } from '../db.js'
import { HttpError, v, todayStr } from '../util.js'
import { analyze } from '../analysis.js'
import { encrypt, decrypt } from '../crypto.js'

const router = Router()

/** DB row -> API object (decrypts title and content). */
export const entryOut = (r) => r && {
  ...parseJson(r, 'emotions', 'tags'),
  title: decrypt(r.title) || '',
  content: decrypt(r.content),
  is_favorite: !!r.is_favorite,
}

function getOwned(id, userId) {
  const e = db.prepare('SELECT * FROM entries WHERE id = ? AND user_id = ?').get(id, userId)
  if (!e) throw new HttpError(404, 'Entry not found', 'not_found')
  return e
}

const lang = (req) => (req.body?.language || req.query?.language) === 'bs' ? 'bs' : 'en'

// Analyze text without saving (the editor's "Reflect" button)
router.post('/analyze', async (req, res) => {
  const content = v.str(req.body.content, 'Content', { required: true, max: 20000 })
  res.json(await analyze(content, { language: lang(req) }))
})

// List with search / filters / pagination.
// Text is encrypted, so the text search runs here after decrypting this user's entries.
router.get('/', (req, res) => {
  const where = ['user_id = @uid']
  const p = { uid: req.userId }
  if (req.query.favorite === 'true') where.push('is_favorite = 1')
  if (req.query.sentiment) { where.push('sentiment_label = @s'); p.s = String(req.query.sentiment) }
  if (req.query.tag) { where.push('tags LIKE @tag'); p.tag = `%"${String(req.query.tag).toLowerCase()}"%` }
  if (req.query.from) { where.push('entry_date >= @from'); p.from = v.date(req.query.from, 'from') }
  if (req.query.to) { where.push('entry_date <= @to'); p.to = v.date(req.query.to, 'to') }

  let items = db.prepare(`SELECT * FROM entries WHERE ${where.join(' AND ')} ORDER BY entry_date DESC, created_at DESC`).all(p).map(entryOut)
  const q = String(req.query.q || '').trim().toLowerCase().slice(0, 100)
  if (q) items = items.filter((e) => e.content.toLowerCase().includes(q) || e.title.toLowerCase().includes(q) || e.tags.some((t) => t.includes(q)))

  const limit = Math.min(100, Number(req.query.limit) || 20)
  const offset = Math.max(0, Number(req.query.offset) || 0)
  res.json({ items: items.slice(offset, offset + limit), total: items.length, limit, offset })
})

router.get('/tags', (req, res) => {
  const rows = db.prepare('SELECT tags FROM entries WHERE user_id = ?').all(req.userId)
  const counts = {}
  for (const r of rows) for (const t of JSON.parse(r.tags)) counts[t] = (counts[t] || 0) + 1
  res.json(Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([tag, count]) => ({ tag, count })))
})

router.get('/:id', (req, res) => res.json(entryOut(getOwned(req.params.id, req.userId))))

function readBody(body, partial = false) {
  return {
    title: v.str(body.title, 'Title', { max: 120 }),
    content: v.str(body.content, 'Content', { required: !partial, min: partial ? 0 : 1, max: 20000 }),
    prompt: v.str(body.prompt, 'Prompt', { max: 300 }),
    mood: v.int(body.mood, 'Mood', { min: 1, max: 5 }),
    tags: v.strList(body.tags, 'Tags'),
    entry_date: v.date(body.entry_date, 'Date'),
    is_favorite: body.is_favorite === undefined ? undefined : body.is_favorite ? 1 : 0,
  }
}

router.post('/', async (req, res) => {
  const b = readBody(req.body)
  const a = await analyze(b.content, { language: lang(req) })
  const info = db.prepare(`INSERT INTO entries
      (user_id, title, content, prompt, mood, emotions, tags, sentiment_score, sentiment_label, word_count, is_favorite, entry_date)
      VALUES (@user_id, @title, @content, @prompt, @mood, @emotions, @tags, @score, @label, @wc, @fav, @date)`)
    .run({
      user_id: req.userId,
      title: encrypt(b.title || ''),
      content: encrypt(b.content),
      prompt: b.prompt || null,
      mood: b.mood ?? null,
      emotions: JSON.stringify(a.emotions),
      tags: JSON.stringify(b.tags || []),
      score: a.score,
      label: a.label,
      wc: a.wordCount,
      fav: b.is_favorite || 0,
      date: b.entry_date || todayStr(),
    })
  res.status(201).json({ entry: entryOut(getOwned(info.lastInsertRowid, req.userId)), analysis: a })
})

router.patch('/:id', async (req, res) => {
  const existing = getOwned(req.params.id, req.userId)
  const b = readBody(req.body, true)
  const next = { ...existing }
  for (const k of ['prompt', 'mood', 'entry_date', 'is_favorite']) if (b[k] !== undefined) next[k] = b[k]
  if (b.title !== undefined || req.body.title === '') next.title = encrypt(b.title || '')
  if (req.body.mood === null) next.mood = null
  if (req.body.prompt === '' || req.body.prompt === null) next.prompt = null
  if (b.tags !== undefined) next.tags = JSON.stringify(b.tags)
  let analysis
  if (b.content !== undefined && b.content.length > 0 && b.content !== decrypt(existing.content)) {
    next.content = encrypt(b.content)
    analysis = await analyze(b.content, { language: lang(req) })
    next.emotions = JSON.stringify(analysis.emotions)
    next.sentiment_score = analysis.score
    next.sentiment_label = analysis.label
    next.word_count = analysis.wordCount
  }
  db.prepare(`UPDATE entries SET title=@title, content=@content, prompt=@prompt, mood=@mood, emotions=@emotions,
      tags=@tags, sentiment_score=@sentiment_score, sentiment_label=@sentiment_label, word_count=@word_count,
      is_favorite=@is_favorite, entry_date=@entry_date, updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
      WHERE id=@id`).run(next)
  res.json({ entry: entryOut(getOwned(existing.id, req.userId)), analysis })
})

router.delete('/:id', (req, res) => {
  getOwned(req.params.id, req.userId)
  db.prepare('DELETE FROM entries WHERE id = ?').run(req.params.id)
  res.status(204).end()
})

export default router
