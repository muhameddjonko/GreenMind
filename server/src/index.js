import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import './db.js'
import { HttpError, requireAuth, v } from './util.js'
import { analyzeText } from './analysis.js'
import authRoutes, { hit } from './routes/auth.js'
import entryRoutes from './routes/entries.js'
import wellnessRoutes from './routes/wellness.js'
import therapistRoutes from './routes/therapists.js'
import statsRoutes from './routes/stats.js'
import accountRoutes from './routes/account.js'

export function createApp() {
  const app = express()
  // Same-origin in dev (Vite proxy) and when the API serves dist/. For a separate frontend host, set CORS_ORIGIN.
  app.use(cors({ origin: process.env.CORS_ORIGIN?.split(',') || true, credentials: true }))
  app.set('trust proxy', 1) // correct req.ip behind Render/Railway/Nginx
  app.use(express.json({ limit: '200kb' }))

  app.get('/api/health', (_req, res) => res.json({ ok: true, ai: !!process.env.OPENAI_API_KEY }))
  // Public, stateless analysis for the landing-page demo (nothing is stored)
  app.post('/api/analyze-demo', (req, res) => {
    hit(`demo:${req.ip}`, 60) // local analysis only: the public demo never spends AI credits
    res.json(analyzeText(v.str(req.body.content, 'Content', { required: true, max: 2000 }), { language: req.body.language }))
  })
  app.use('/api/auth', authRoutes)
  app.use('/api', therapistRoutes) // browsing is public; booking routes require auth internally
  app.use('/api/entries', requireAuth, entryRoutes)
  app.use('/api/stats', requireAuth, statsRoutes)
  app.use('/api/account', requireAuth, accountRoutes)
  app.use('/api', requireAuth, wellnessRoutes)

  app.use('/api', (_req, _res) => { throw new HttpError(404, 'Not found') })

  // Serve the built frontend in production (npm run build at the project root)
  const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'dist')
  if (fs.existsSync(dist)) {
    app.use(express.static(dist))
    app.get(/^\/(?!api).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')))
  }

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body' })
    const status = err.status || 500
    if (status >= 500) console.error(err)
    res.status(status).json({ error: status >= 500 ? 'Something went wrong on our side' : err.message, code: status >= 500 ? 'server_error' : err.code })
  })
  return app
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 4000
  createApp().listen(port, () => console.log(`[greenmind] API listening on http://localhost:${port}`))
}
