import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'

process.env.DB_PATH = ':memory:'
process.env.JWT_SECRET = 'test-secret'
const { createApp } = await import('../src/index.js')
const { analyzeText, analyze } = await import('../src/analysis.js')
const { computeStreaks } = await import('../src/routes/stats.js')
const { default: db } = await import('../src/db.js')
const { encrypt, decrypt } = await import('../src/crypto.js')

let server, base
// Simple cookie jar per "browser"
function client() {
  let cookie = ''
  return async (method, path, body) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    })
    const set = res.headers.get('set-cookie')
    if (set) cookie = set.split(';')[0].endsWith('=') ? '' : set.split(';')[0]
    const text = await res.text()
    return { status: res.status, body: text ? JSON.parse(text) : null, setCookie: set }
  }
}
const ana = client()
const anon = client()

before(async () => {
  server = createApp().listen(0)
  await new Promise((r) => server.once('listening', r))
  base = `http://127.0.0.1:${server.address().port}/api`
})
after(() => server.close())

test('auth uses an httpOnly cookie and no token in the body', async () => {
  const r = await ana('POST', '/auth/register', { name: 'Ana', email: 'ana@test.com', password: 'secret123' })
  assert.equal(r.status, 201)
  assert.equal(r.body.token, undefined)
  assert.match(r.setCookie, /gm_session=.+HttpOnly/i)
  assert.equal((await ana('GET', '/auth/me')).body.user.email, 'ana@test.com')
  assert.equal((await anon('GET', '/entries')).status, 401)
  const dup = await anon('POST', '/auth/register', { name: 'Ana', email: 'ANA@test.com', password: 'secret123' })
  assert.equal(dup.status, 409); assert.equal(dup.body.code, 'email_taken')
})

test('logout clears the session', async () => {
  const c = client()
  await c('POST', '/auth/register', { name: 'Lo', email: 'lo@test.com', password: 'secret123' })
  assert.equal((await c('POST', '/auth/logout')).status, 204)
  assert.equal((await c('GET', '/auth/me')).status, 401)
})

test('journal text is encrypted in the database but readable through the API', async () => {
  const r = await ana('POST', '/entries', { title: 'Good day', content: 'I feel calm and grateful today.', mood: 4, tags: ['Work', 'work'], entry_date: '2026-12-10' })
  assert.equal(r.status, 201)
  assert.equal(r.body.entry.content, 'I feel calm and grateful today.')
  assert.equal(r.body.entry.sentiment_label, 'positive')
  assert.deepEqual(r.body.entry.tags, ['work'])
  const raw = db.prepare('SELECT title, content FROM entries WHERE id = ?').get(r.body.entry.id)
  assert.match(raw.content, /^enc:v1:/)
  assert.match(raw.title, /^enc:v1:/)
  assert.ok(!raw.content.includes('grateful'))

  const id = r.body.entry.id
  assert.equal((await ana('GET', '/entries?q=GRATEFUL')).body.total, 1) // search works on decrypted text
  assert.equal((await ana('GET', '/entries?q=nothing-like-this')).body.total, 0)
  const u = await ana('PATCH', `/entries/${id}`, { content: 'Stressed and anxious about exams.', is_favorite: true })
  assert.equal(u.body.entry.sentiment_label, 'negative'); assert.equal(u.body.entry.is_favorite, true)
  assert.equal((await ana('DELETE', `/entries/${id}`)).status, 204)
  assert.equal((await ana('GET', `/entries/${id}`)).status, 404)
})

test('crypto round trip and legacy plain text', () => {
  const e = encrypt('Dragi dnevniče, šđčćž 🌿')
  assert.notEqual(e, encrypt('Dragi dnevniče, šđčćž 🌿')) // random IV
  assert.equal(decrypt(e), 'Dragi dnevniče, šđčćž 🌿')
  assert.equal(decrypt('old plain text'), 'old plain text')
})

test('other users cannot read my entries', async () => {
  const mine = await ana('POST', '/entries', { content: 'private thought' })
  const bo = client()
  await bo('POST', '/auth/register', { name: 'Bo', email: 'bo@test.com', password: 'secret123' })
  assert.equal((await bo('GET', `/entries/${mine.body.entry.id}`)).status, 404)
  assert.equal((await bo('GET', '/entries')).body.total, 0)
})

test('moods (with encrypted notes), stats and streaks', async () => {
  for (const [d, m, s] of [['2026-12-14', 3, 6], ['2026-12-15', 4, 8], ['2026-12-16', 5, 8]])
    assert.equal((await ana('POST', '/moods', { mood: m, sleep_hours: s, log_date: d, emotions: ['calm'], note: 'secret note' })).status, 201)
  assert.match(db.prepare('SELECT note FROM mood_logs LIMIT 1').get().note, /^enc:v1:/)
  assert.equal((await ana('GET', '/moods?today=2026-12-16')).body[0].note, 'secret note')
  const r = await ana('GET', '/stats?today=2026-12-16&days=14')
  assert.equal(r.body.streaks.current, 3)
  assert.equal(r.body.series.at(-1).mood, 5)
  assert.ok(r.body.insights.every((i) => i.params && i.type))
})

test('computeStreaks handles gaps and yesterday', () => {
  assert.deepEqual(computeStreaks(['2026-01-01', '2026-01-02', '2026-01-04'], '2026-01-05'), { current: 1, longest: 2 })
  assert.deepEqual(computeStreaks([], '2026-01-05'), { current: 0, longest: 0 })
})

test('therapist accounts: sign up, receive, confirm and decline requests', async () => {
  const doc = client()
  let r = await doc('POST', '/auth/register', {
    name: 'Dr. Test', email: 'doc@test.com', password: 'secret123', role: 'therapist',
    practice: { title: 'Psychologist', specialty: 'Anxiety', location: 'Sarajevo', price: 50, languages: ['bosnian', 'english'], modes: ['online'] },
  })
  assert.equal(r.status, 201)
  assert.equal(r.body.user.role, 'therapist')
  const listingId = r.body.user.therapist.id

  // sample listings (no account) can't be booked
  const list = (await anon('GET', '/therapists')).body.items
  const sample = list.find((x) => !x.has_account)
  assert.equal(list[0].has_account, true) // real accounts listed first
  const date = '2027-01-12' // Tuesday
  assert.equal((await ana('POST', '/appointments', { therapist_id: sample.id, date, time: '10:00' })).body.code, 'not_bookable')

  r = await ana('POST', '/appointments', { therapist_id: listingId, date, time: '10:00', mode: 'online', note: 'Hello, first time.' })
  assert.equal(r.status, 201)
  const apptId = r.body.id
  assert.equal((await ana('POST', '/appointments', { therapist_id: listingId, date, time: '10:00', mode: 'online' })).status, 409)
  assert.equal((await doc('POST', '/appointments', { therapist_id: listingId, date, time: '11:00' })).status, 403)

  // therapist inbox
  assert.equal((await ana('GET', '/therapist/requests')).status, 403) // clients can't open it
  const inbox = (await doc('GET', '/therapist/requests')).body
  assert.equal(inbox.length, 1)
  assert.equal(inbox[0].client_name, 'Ana')
  assert.equal(inbox[0].note, 'Hello, first time.')
  assert.equal(inbox[0].content, undefined)

  r = await doc('PATCH', `/therapist/requests/${apptId}`, { status: 'confirmed', response_note: 'See you then. Link to follow.' })
  assert.equal(r.body.status, 'confirmed')
  assert.equal((await doc('PATCH', `/therapist/requests/${apptId}`, { status: 'requested' })).status, 400)
  const mine = (await ana('GET', '/appointments')).body.find((a) => a.id === apptId)
  assert.equal(mine.status, 'confirmed'); assert.equal(mine.response_note, 'See you then. Link to follow.')

  // decline frees the slot
  r = await doc('PATCH', `/therapist/requests/${apptId}`, { status: 'declined' })
  assert.equal(r.body.status, 'declined')
  assert.equal((await ana('POST', '/appointments', { therapist_id: listingId, date, time: '10:00', mode: 'online' })).status, 201)

  // listing edits
  r = await doc('PATCH', '/therapist/listing', { price: 60, accepting: false })
  assert.equal(r.body.price, 60); assert.equal(r.body.accepting, false)
})

test('login limits are stored in the database', async () => {
  const c = client()
  await c('POST', '/auth/register', { name: 'Lim', email: 'lim@test.com', password: 'secret123' })
  for (let i = 0; i < 8; i++) assert.equal((await c('POST', '/auth/login', { email: 'lim@test.com', password: 'wrong' })).status, 401)
  const locked = await c('POST', '/auth/login', { email: 'lim@test.com', password: 'secret123' })
  assert.equal(locked.status, 429); assert.equal(locked.body.code, 'too_many_attempts')
  assert.ok(db.prepare("SELECT count FROM auth_attempts WHERE key = 'login:lim@test.com'").get().count >= 8)
  db.prepare("DELETE FROM auth_attempts WHERE key = 'login:lim@test.com'").run() // e.g. after the window passes
  assert.equal((await c('POST', '/auth/login', { email: 'lim@test.com', password: 'secret123' })).status, 200)
})

test('goals toggle and toolbox sessions', async () => {
  const goals = (await ana('GET', '/goals?today=2026-12-16')).body
  assert.equal(goals.length, 3)
  const r = await ana('POST', `/goals/${goals[0].id}/toggle`, { today: '2026-12-16' })
  assert.equal(r.body.done_today, true)
  assert.equal((await ana('POST', '/toolbox/sessions', { tool: 'breathing', duration_seconds: 240, mood_before: 2, mood_after: 4 })).status, 201)
})

test('prompts include Bosnian text; export decrypts; account delete', async () => {
  const p = (await ana('GET', '/prompts/daily?today=2026-12-16')).body
  assert.ok(p.text && p.text_bs)
  const ex = (await ana('GET', '/account/export')).body
  assert.ok(ex.entries.every((e) => !String(e.content).startsWith('enc:')))
  assert.equal((await ana('DELETE', '/account', { password: 'wrong' })).status, 400)
  assert.equal((await ana('DELETE', '/account', { password: 'secret123' })).status, 204)
  assert.equal((await ana('GET', '/auth/me')).status, 401)
})

test('local analysis: phrases, negation, Bosnian, crisis', () => {
  assert.ok(!analyzeText('Is the project good enough?').emotions.includes('joy'))
  assert.notEqual(analyzeText('I am not happy at all').label, 'positive')
  assert.equal(analyzeText('Osjećam se tužno i usamljeno.').label, 'negative')
  assert.equal(analyzeText('Danas sam bila jako sretna i zahvalna.').label, 'positive')
  assert.ok(!analyzeText('Ja sam student.').emotions.includes('loneliness'))
  assert.equal(analyzeText('Sometimes I want to die').crisis, true)
  assert.equal(analyzeText('Ne želim više da živim').crisis, true)
  assert.equal(analyzeText('I will end my day with a walk').crisis, false)
  assert.equal(analyzeText('Feeling sad', { language: 'bs' }).insight.includes('tugu'), true)
})

test('AI analysis is used when configured, falls back on failure, skips crisis text', async () => {
  process.env.OPENAI_API_KEY = 'test'
  let calls = 0
  const ok = async () => { calls++; return { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify({ label: 'mixed', score: 0.1, emotions: ['hope', 'stress', 'made-up'], insight: 'AI says hi.' }) } }] }) } }
  const a = await analyze('Busy week, but hopeful.', { fetchImpl: ok })
  assert.equal(a.source, 'ai'); assert.equal(a.label, 'mixed'); assert.deepEqual(a.emotions, ['hope', 'stress'])
  const failing = async () => { throw new Error('network down') }
  assert.equal((await analyze('I feel calm.', { fetchImpl: failing })).source, 'local')
  await analyze('I want to die', { fetchImpl: ok })
  assert.equal(calls, 1) // crisis text never sent
  delete process.env.OPENAI_API_KEY
})
