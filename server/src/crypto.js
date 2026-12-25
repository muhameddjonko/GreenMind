// Encryption at rest for sensitive text (journal entries, notes).
// AES-256-GCM with a random IV per value. Stored as "enc:v1:<base64(iv|tag|ciphertext)>".
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const PREFIX = 'enc:v1:'
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const KEY_FILE = path.join(__dirname, '..', 'data', 'data.key')

function loadKey() {
  const fromEnv = process.env.DATA_KEY
  if (fromEnv) {
    const key = /^[0-9a-f]{64}$/i.test(fromEnv) ? Buffer.from(fromEnv, 'hex') : Buffer.from(fromEnv, 'base64')
    if (key.length !== 32) throw new Error('DATA_KEY must be 32 bytes (64 hex characters)')
    return key
  }
  if (process.env.DB_PATH === ':memory:') return crypto.randomBytes(32) // tests
  // Development fallback: create a key file next to the database, once.
  if (!fs.existsSync(KEY_FILE)) {
    fs.mkdirSync(path.dirname(KEY_FILE), { recursive: true })
    fs.writeFileSync(KEY_FILE, crypto.randomBytes(32).toString('hex'), { mode: 0o600 })
    console.warn(`[greenmind] Created an encryption key at ${KEY_FILE}. Back it up: without it, journal entries can't be read. In production set DATA_KEY instead.`)
  }
  return Buffer.from(fs.readFileSync(KEY_FILE, 'utf8').trim(), 'hex')
}

const KEY = loadKey()

export function encrypt(text) {
  if (text === null || text === undefined || text === '') return text
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', KEY, iv)
  const enc = Buffer.concat([cipher.update(String(text), 'utf8'), cipher.final()])
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), enc]).toString('base64')
}

export function decrypt(value) {
  if (typeof value !== 'string' || !value.startsWith(PREFIX)) return value // plain (legacy) value
  const buf = Buffer.from(value.slice(PREFIX.length), 'base64')
  const decipher = crypto.createDecipheriv('aes-256-gcm', KEY, buf.subarray(0, 12))
  decipher.setAuthTag(buf.subarray(12, 28))
  return Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()]).toString('utf8')
}

export const isEncrypted = (v) => typeof v === 'string' && v.startsWith(PREFIX)
