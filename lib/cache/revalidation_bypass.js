/**
 * Short-lived signal that Notion data caches should be skipped.
 * The in-process flag covers the serverless instance that is regenerating
 * the page. On Vercel, a runtime-cache marker covers other instances.
 * The marker is a timestamp, never a secret.
 */

const BYPASS_MS = 120 * 1000
const SHARED_KEY = 'notion-data-purge-at'
const SHARED_READ_TIMEOUT_MS = 800
const SHARED_MEMO_MS = 5000

let localBypassUntil = 0
let sharedMemo = { checkedAt: 0, active: false }

function isBuildLike() {
  return (
    process.env.npm_lifecycle_event === 'build' ||
    process.env.npm_lifecycle_event === 'export' ||
    process.env.BUILD_MODE === 'true' ||
    process.env.NEXT_PHASE === 'phase-production-build'
  )
}

function withTimeout(promise, ms) {
  return new Promise(resolve => {
    const timer = setTimeout(() => resolve(null), ms)
    promise.then(
      value => {
        clearTimeout(timer)
        resolve(value)
      },
      () => {
        clearTimeout(timer)
        resolve(null)
      }
    )
  })
}

async function loadVercelRuntimeCache() {
  if (process.env.VERCEL !== '1' || isBuildLike()) return null
  // Without these, @vercel/functions warns and falls back to process memory,
  // which the local bypass flag already covers.
  if (
    !process.env.RUNTIME_CACHE_ENDPOINT ||
    !process.env.RUNTIME_CACHE_HEADERS
  ) {
    return null
  }
  try {
    const mod = await import('@vercel/functions')
    if (!mod || typeof mod.getCache !== 'function') return null
    return mod.getCache()
  } catch {
    return null
  }
}

export async function markNotionDataCacheBypass() {
  localBypassUntil = Date.now() + BYPASS_MS
  const cache = await loadVercelRuntimeCache()
  if (!cache || typeof cache.set !== 'function') return
  try {
    await withTimeout(
      cache.set(
        SHARED_KEY,
        { at: Date.now() },
        {
          ttl: Math.ceil(BYPASS_MS / 1000),
          tags: ['notion-revalidate']
        }
      ),
      SHARED_READ_TIMEOUT_MS
    )
  } catch {
    // Same-instance regeneration still sees localBypassUntil.
  }
}

async function isSharedBypassActive() {
  const now = Date.now()
  if (now - sharedMemo.checkedAt < SHARED_MEMO_MS) return sharedMemo.active

  sharedMemo = { checkedAt: now, active: false }
  const cache = await loadVercelRuntimeCache()
  if (!cache || typeof cache.get !== 'function') return false

  try {
    const stored = await withTimeout(
      cache.get(SHARED_KEY),
      SHARED_READ_TIMEOUT_MS
    )
    const at =
      stored && typeof stored === 'object' ? Number(stored.at) : Number(stored)
    const active = Number.isFinite(at) && now - at >= 0 && now - at < BYPASS_MS
    sharedMemo = { checkedAt: now, active }
    return active
  } catch {
    return false
  }
}

export async function isNotionDataCacheBypassed() {
  if (Date.now() < localBypassUntil) return true
  if (process.env.VERCEL !== '1' || isBuildLike()) return false
  return isSharedBypassActive()
}

export function resetNotionDataCacheBypassForTests() {
  localBypassUntil = 0
  sharedMemo = { checkedAt: 0, active: false }
}
