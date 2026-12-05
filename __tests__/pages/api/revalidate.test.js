const cleanCache = jest.fn()
const clearCache = jest.fn()
const markNotionDataCacheBypass = jest.fn(async () => {})

jest.mock('@/lib/cache/local_file_cache', () => ({
  cleanCache: (...args) => cleanCache(...args)
}))

jest.mock('@/lib/cache/memory_cache', () => ({
  clearCache: (...args) => clearCache(...args)
}))

jest.mock('@/lib/cache/revalidation_bypass', () => ({
  markNotionDataCacheBypass: (...args) => markNotionDataCacheBypass(...args)
}))

import handler from '@/pages/api/revalidate'

const TOKEN = 'test-token'

function mockRes() {
  const res = {
    statusCode: 200,
    headers: {},
    body: null,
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
  return res
}

describe('POST /api/revalidate', () => {
  const original = process.env.REVALIDATION_TOKEN
  let errorSpy

  beforeEach(() => {
    cleanCache.mockReset()
    clearCache.mockReset()
    markNotionDataCacheBypass.mockReset()
    markNotionDataCacheBypass.mockResolvedValue(undefined)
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
  })

  it('revalidates a path and purges local data caches', async () => {
    const res = mockRes()
    await handler(
      {
        method: 'POST',
        headers: { authorization: `Bearer ${TOKEN}` },
        body: { path: '/archive/' }
      },
      res
    )
    expect(res.statusCode).toBe(200)
    expect(res.body.ok).toBe(true)
    expect(res.body.dataCachePurged).toBe(true)
    expect(res.body.results).toEqual([{ path: '/archive', revalidated: true }])
    expect(res.revalidate).toHaveBeenCalledWith('/archive')
    expect(clearCache).toHaveBeenCalled()
    expect(cleanCache).toHaveBeenCalled()
    expect(markNotionDataCacheBypass).toHaveBeenCalled()
    expect(JSON.stringify(res.body)).not.toContain(TOKEN)
    expect(errorSpy).not.toHaveBeenCalled()
  })

  it('accepts the body field and does not log thrown revalidate errors', async () => {
    const res = mockRes()
    res.revalidate.mockRejectedValue(new Error(`failed ${TOKEN}`))
    await handler(
      {
        method: 'POST',
        headers: {},
        body: { token: TOKEN, paths: ['/'] }
      },
      res
    )
    expect(res.statusCode).toBe(200)
    expect(res.body.ok).toBe(false)
    expect(res.body.results).toEqual([{ path: '/', revalidated: false }])
    const logged = errorSpy.mock.calls.flat().join(' ')
    expect(logged).not.toContain(TOKEN)
    expect(logged).toContain('[revalidate] path failed')
  })

  it('still revalidates when the file cache cannot be cleared', async () => {
    cleanCache.mockImplementation(() => {
      throw new Error('read-only filesystem')
    })
    const res = mockRes()
    await handler(
      {
        method: 'POST',
        headers: { authorization: `Bearer ${TOKEN}` },
        body: { path: '/' }
      },
      res
    )
    expect(res.statusCode).toBe(200)
    expect(res.body.ok).toBe(true)
    expect(res.body.dataCachePurged).toBe(true)
    expect(res.revalidate).toHaveBeenCalledWith('/')
    const logged = errorSpy.mock.calls.flat().join(' ')
    expect(logged).toContain('[revalidate] file purge skipped')
    expect(logged).not.toContain(TOKEN)
    expect(logged).not.toContain('read-only filesystem')
  })

  it('rejects paths outside the site', async () => {
    const res = mockRes()
    await handler(
      {
        method: 'POST',
        headers: { authorization: `Bearer ${TOKEN}` },
        body: { path: 'https://example.com/phish' }
      },
      res
    )
    expect(res.statusCode).toBe(400)
    expect(res.revalidate).not.toHaveBeenCalled()
  })
})
