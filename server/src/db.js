import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PROMPTS, THERAPISTS } from './seed-data.js'
import { encrypt, isEncrypted } from './crypto.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'greenmind.db')

if (DB_PATH !== ':memory:') fs.mkdirSync(path.dirname(DB_PATH), { recursive: true })

// Uses Node's built-in SQLite (Node 22.13+): no native build, no Python or compiler needed.
const db = new DatabaseSync(DB_PATH)
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;')

// Like better-sqlite3, allow passing an object with extra keys: keep only the @params a query uses.
const rawPrepare = db.prepare.bind(db)
db.prepare = (sql) => {
  const stmt = rawPrepare(sql)
  const names = new Set([...sql.matchAll(/[@:$]([A-Za-z_][A-Za-z0-9_]*)/g)].map((m) => m[1]))
  const pick = (args) => {
    const a = args[0]
    if (args.length === 1 && a && typeof a === 'object' && !Array.isArray(a)) {
      const o = {}
      for (const k of names) if (k in a) o[k] = a[k] === undefined ? null : a[k]
      return [o]
    }
    return args.map((x) => (x === undefined ? null : x))
  }
  return {
    run: (...args) => stmt.run(...pick(args)),
    get: (...args) => stmt.get(...pick(args)),
    all: (...args) => stmt.all(...pick(args)),
  }
}

/** db.transaction(fn) returns a function that runs fn inside BEGIN/COMMIT (rolls back on error). */
db.transaction = (fn) => (...args) => {
  db.exec('BEGIN')
  try {
    const result = fn(...args)
    db.exec('COMMIT')
    return result
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  bio           TEXT NOT NULL DEFAULT '',
  avatar_color  TEXT NOT NULL DEFAULT '#2e7d2e',
  weekly_goal   INTEGER NOT NULL DEFAULT 4,
  role          TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','therapist')),
  therapist_id  INTEGER REFERENCES therapists(id) ON DELETE SET NULL,
  language      TEXT NOT NULL DEFAULT 'en',
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS entries (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title           TEXT NOT NULL DEFAULT '',
  content         TEXT NOT NULL,
  prompt          TEXT,
  mood            INTEGER CHECK (mood BETWEEN 1 AND 5),
  emotions        TEXT NOT NULL DEFAULT '[]',
  tags            TEXT NOT NULL DEFAULT '[]',
  sentiment_score REAL,
  sentiment_label TEXT,
  word_count      INTEGER NOT NULL DEFAULT 0,
  is_favorite     INTEGER NOT NULL DEFAULT 0,
  entry_date      TEXT NOT NULL,
  created_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_entries_user_date ON entries(user_id, entry_date DESC);

CREATE TABLE IF NOT EXISTS mood_logs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mood        INTEGER NOT NULL CHECK (mood BETWEEN 1 AND 5),
  energy      INTEGER CHECK (energy BETWEEN 1 AND 5),
  sleep_hours REAL CHECK (sleep_hours BETWEEN 0 AND 24),
  emotions    TEXT NOT NULL DEFAULT '[]',
  note        TEXT NOT NULL DEFAULT '',
  log_date    TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_moods_user_date ON mood_logs(user_id, log_date DESC);

CREATE TABLE IF NOT EXISTS prompts (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL,
  text     TEXT NOT NULL UNIQUE,
  text_bs  TEXT
);

CREATE TABLE IF NOT EXISTS therapists (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  name         TEXT NOT NULL,
  title        TEXT NOT NULL,
  specialty    TEXT NOT NULL,
  location     TEXT NOT NULL,
  languages    TEXT NOT NULL DEFAULT '[]',
  modes        TEXT NOT NULL DEFAULT '[]',
  rating       REAL NOT NULL DEFAULT 0,
  review_count INTEGER NOT NULL DEFAULT 0,
  price        INTEGER NOT NULL,
  insurance    TEXT NOT NULL DEFAULT '[]',
  bio          TEXT NOT NULL DEFAULT '',
  accepting    INTEGER NOT NULL DEFAULT 1,
  source       TEXT NOT NULL DEFAULT 'sample'
);

CREATE TABLE IF NOT EXISTS appointments (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  therapist_id INTEGER NOT NULL REFERENCES therapists(id),
  date         TEXT NOT NULL,
  time         TEXT NOT NULL,
  mode         TEXT NOT NULL DEFAULT 'online',
  note         TEXT NOT NULL DEFAULT '',
  status       TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','confirmed','declined','cancelled','completed')),
  response_note TEXT NOT NULL DEFAULT '',
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_appt_slot ON appointments(therapist_id, date, time) WHERE status NOT IN ('cancelled','declined');

CREATE TABLE IF NOT EXISTS toolbox_sessions (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id          INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tool             TEXT NOT NULL,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  mood_before      INTEGER CHECK (mood_before BETWEEN 1 AND 5),
  mood_after       INTEGER CHECK (mood_after BETWEEN 1 AND 5),
  created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS goals (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id          INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title            TEXT NOT NULL,
  icon             TEXT NOT NULL DEFAULT '🌱',
  target_per_week  INTEGER NOT NULL DEFAULT 3 CHECK (target_per_week BETWEEN 1 AND 7),
  archived         INTEGER NOT NULL DEFAULT 0,
  created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- Login / sign-up attempt counters (survive restarts)
CREATE TABLE IF NOT EXISTS auth_attempts (
  key      TEXT PRIMARY KEY,
  count    INTEGER NOT NULL DEFAULT 0,
  reset_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS goal_checkins (
  goal_id INTEGER NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
  date    TEXT NOT NULL,
  PRIMARY KEY (goal_id, date)
);
`)

// ---------- migrations for databases created by earlier versions ----------
const hasColumn = (table, col) => db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === col)
const addColumn = (table, col, def) => { if (!hasColumn(table, col)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`) }
addColumn('users', 'role', "TEXT NOT NULL DEFAULT 'user'")
addColumn('users', 'therapist_id', 'INTEGER REFERENCES therapists(id) ON DELETE SET NULL')
addColumn('users', 'language', "TEXT NOT NULL DEFAULT 'en'")
addColumn('prompts', 'text_bs', 'TEXT')
addColumn('therapists', 'source', "TEXT NOT NULL DEFAULT 'sample'")

// appointments: add 'declined' status + response_note (SQLite can't alter a CHECK, so rebuild the table)
const apptSql = db.prepare("SELECT sql FROM sqlite_master WHERE name = 'appointments'").get()?.sql || ''
if (!apptSql.includes("'declined'")) {
  db.transaction(() => {
    db.exec(`ALTER TABLE appointments RENAME TO appointments_old;
      DROP INDEX IF EXISTS idx_appt_slot;
      CREATE TABLE appointments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        therapist_id INTEGER NOT NULL REFERENCES therapists(id),
        date TEXT NOT NULL, time TEXT NOT NULL,
        mode TEXT NOT NULL DEFAULT 'online',
        note TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','confirmed','declined','cancelled','completed')),
        response_note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));
      INSERT INTO appointments (id, user_id, therapist_id, date, time, mode, note, status, created_at)
        SELECT id, user_id, therapist_id, date, time, mode, note, status, created_at FROM appointments_old;
      DROP TABLE appointments_old;
      CREATE UNIQUE INDEX idx_appt_slot ON appointments(therapist_id, date, time) WHERE status NOT IN ('cancelled','declined');`)
  })()
}

// Encrypt any sensitive text still stored in plain form (from older versions)
db.transaction(() => {
  for (const [table, cols] of [['entries', ['title', 'content']], ['mood_logs', ['note']], ['appointments', ['note', 'response_note']]]) {
    for (const row of db.prepare(`SELECT id, ${cols.join(', ')} FROM ${table}`).all()) {
      const changed = cols.filter((c) => row[c] && !isEncrypted(row[c]))
      if (!changed.length) continue
      db.prepare(`UPDATE ${table} SET ${changed.map((c) => `${c} = @${c}`).join(', ')} WHERE id = @id`)
        .run({ id: row.id, ...Object.fromEntries(changed.map((c) => [c, encrypt(row[c])])) })
    }
  }
})()

// ---------- seed reference data (idempotent) ----------
const insertPrompt = db.prepare('INSERT OR IGNORE INTO prompts (category, text, text_bs) VALUES (?, ?, ?)')
const setPromptBs = db.prepare('UPDATE prompts SET text_bs = ? WHERE text = ? AND text_bs IS NULL')
db.transaction(() => {
  for (const [category, list] of Object.entries(PROMPTS)) for (const [en, bs] of list) { insertPrompt.run(category, en, bs); setPromptBs.run(bs, en) }
})()

if (db.prepare('SELECT COUNT(*) c FROM therapists').get().c === 0) {
  const ins = db.prepare(`INSERT INTO therapists
    (name, title, specialty, location, languages, modes, rating, review_count, price, insurance, bio, accepting)
    VALUES (@name,@title,@specialty,@location,@languages,@modes,@rating,@review_count,@price,@insurance,@bio,@accepting)`)
  db.transaction(() => {
    for (const t of THERAPISTS) ins.run({
      ...t,
      languages: JSON.stringify(t.languages),
      modes: JSON.stringify(t.modes),
      insurance: JSON.stringify(t.insurance),
      accepting: t.accepting ? 1 : 0,
    })
  })()
}

export default db

/** Parse JSON columns on a row in place. */
export function parseJson(row, ...cols) {
  if (!row) return row
  for (const c of cols) {
    try { row[c] = JSON.parse(row[c] ?? '[]') } catch { row[c] = [] }
  }
  return row
}
