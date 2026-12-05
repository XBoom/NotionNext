describe('revalidation bypass', () => {
  const originalVercel = process.env.VERCEL
  const originalEnableCache = process.env.ENABLE_CACHE

  afterEach(() => {
    if (originalVercel === undefined) delete process.env.VERCEL
    else process.env.VERCEL = originalVercel
    if (originalEnableCache === undefined) delete process.env.ENABLE_CACHE
    else process.env.ENABLE_CACHE = originalEnableCache
    jest.resetModules()
  })

  async function load() {
    process.env.ENABLE_CACHE = 'true'
    delete process.env.VERCEL
    jest.resetModules()
    const memory = require('@/lib/cache/memory_cache')
    const { getDataFromCache } = require('@/lib/cache/cache_manager')
    const bypass = require('@/lib/cache/revalidation_bypass')
    memory.clearCache()
    bypass.resetNotionDataCacheBypassForTests()
    return { memory, getDataFromCache, bypass }
  }

  it('is inactive off Vercel until this process marks a bypass', async () => {
    const { bypass } = await load()
    expect(await bypass.isNotionDataCacheBypassed()).toBe(false)
    await bypass.markNotionDataCacheBypass()
    expect(await bypass.isNotionDataCacheBypassed()).toBe(true)
  })

  it('skips cached Notion data while the bypass is active', async () => {
    const { memory, getDataFromCache, bypass } = await load()
    await memory.setCache('notion:test-key', { title: 'stale' }, 60)
    expect(await memory.getCache('notion:test-key')).toEqual({ title: 'stale' })
    expect(await getDataFromCache('notion:test-key')).toEqual({
      title: 'stale'
    })

    await bypass.markNotionDataCacheBypass()
    memory.clearCache()
    await memory.setCache('notion:test-key', { title: 'stale' }, 60)
    expect(await getDataFromCache('notion:test-key')).toBeNull()
  })
})
