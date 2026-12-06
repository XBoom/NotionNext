/** @jest-environment node */
import handler from '@/pages/api/revalidate'

jest.mock('@/blog.config', () => ({}))
jest.mock('@/lib/cache/cache_manager', () => ({
  clearDataCache: jest.fn(async () => ['memory'])
}))
jest.mock('@/lib/db/SiteDataApi', () => ({ fetchGlobalAllData: jest.fn() }))
jest.mock('@/lib/server/revalidation', () => ({
  ...jest.requireActual('@/lib/server/revalidation'),
  collectRevalidationPaths: jest.fn()
}))

const TOKEN = 'test-token'

function mockRes() {
  return {
    headers: {},
    setHeader(name, value) {
      this.headers[name] = value
    },
    status(code) {
      this.statusCode = code
      return this
    },
    json(payload) {
      this.body = payload
      return this
    },
    revalidate: jest.fn(async () => {})
  }
}

describe('POST /api/revalidate auth', () => {
  const original = process.env.REVALIDATION_TOKEN
  let errorSpy

  beforeEach(() => {
    process.env.REVALIDATION_TOKEN = TOKEN
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    errorSpy.mockRestore()
    if (original === undefined) delete process.env.REVALIDATION_TOKEN
    else process.env.REVALIDATION_TOKEN = original
  })

  it('rejects non-POST requests', async () => {
    const res = mockRes()
    await handler({ method: 'GET', headers: {}, body: {} }, res)
    expect(res.statusCode).toBe(405)
    expect(res.headers.Allow).toBe('POST')
    expect(res.revalidate).not.toHaveBeenCalled()
  })

  it('stays disabled when the environment variable is missing', async () => {
    delete process.env.REVALIDATION_TOKEN
    const res = mockRes()
    await handler(
      {
        method: 'POST',
        headers: { authorization: `Bearer ${TOKEN}` },
        body: { path: '/' }
      },
      res
    )
    expect(res.statusCode).toBe(503)
    expect(JSON.stringify(res.body)).not.toContain(TOKEN)
    expect(res.revalidate).not.toHaveBeenCalled()
  })

  it('does not accept the token from the query string', async () => {
    const res = mockRes()
    await handler(
      {
        method: 'POST',
        headers: {},
        query: { token: TOKEN },
        body: { path: '/' }
      },
      res
    )
    expect(res.statusCode).toBe(401)
    expect(res.revalidate).not.toHaveBeenCalled()
    expect(JSON.stringify(res.body)).not.toContain(TOKEN)
  })

  it('accepts the JSON body field and does not echo the token', async () => {
    const res = mockRes()
    await handler(
      {
        method: 'POST',
        headers: {},
        body: { token: TOKEN, path: '/archive' }
      },
      res
    )
    expect(res.statusCode).toBe(200)
    expect(res.body.ok).toBe(true)
    expect(res.revalidate).toHaveBeenCalledWith('/archive')
    expect(JSON.stringify(res.body)).not.toContain(TOKEN)
    expect(errorSpy).not.toHaveBeenCalled()
  })
})
