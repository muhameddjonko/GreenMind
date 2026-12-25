import { describe, it, expect } from 'vitest'
import { mockFetch } from './setup'
import { api } from '../lib/api'

describe('api client', () => {
  it('sends cookies and never an Authorization header', async () => {
    const calls = mockFetch({ 'GET /auth/me': [200, { user: { id: 1 } }] })
    await api.get('/auth/me')
    expect(calls[0].opts.credentials).toBe('include')
    expect(calls[0].opts.headers.Authorization).toBeUndefined()
  })

  it('turns error codes into translated messages', async () => {
    mockFetch({ 'POST /auth/login': [401, { error: 'Email or password is incorrect', code: 'invalid_credentials' }] })
    await expect(api.post('/auth/login', {})).rejects.toMatchObject({ status: 401, code: 'invalid_credentials', message: 'Email or password is incorrect.' })
  })

  it('reports a network failure clearly', async () => {
    globalThis.fetch = async () => { throw new TypeError('Failed to fetch') }
    await expect(api.get('/stats')).rejects.toMatchObject({ code: 'network' })
  })
})
