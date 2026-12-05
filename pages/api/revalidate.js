import { cleanCache } from '@/lib/cache/local_file_cache'
import { clearCache } from '@/lib/cache/memory_cache'
import { markNotionDataCacheBypass } from '@/lib/cache/revalidation_bypass'
import {
  extractPresentedToken,
  getExpectedRevalidationToken,
  resolveRevalidatePaths,
  tokensMatch
} from '@/lib/server/onDemandRevalidate'

/**
 * On-demand ISR revalidation.
 *
 * POST /api/revalidate
 * Header: Authorization (Bearer)
 * JSON body field: token
 * JSON body fields for targets: path, paths, all
 *
 * REVALIDATION_TOKEN is read from the server environment only.
 * Do not log, print, or commit that value.
 */
export const config = {
  api: {
    bodyParser: {
      sizeLimit: '16kb'
    }
  }
}

async function purgeDataCaches() {
  let bypassed = false
  let memoryCleared = false
  try {
    await markNotionDataCacheBypass()
    bypassed = true
  } catch {
    console.error('[revalidate] bypass mark failed')
  }
  try {
    clearCache()
    memoryCleared = true
  } catch {
    console.error('[revalidate] memory purge failed')
  }
  try {
    // The deployment filesystem is often read-only. Missing this cleanup
    // must not fail the request; the bypass flag skips those reads.
    cleanCache()
  } catch {
    console.error('[revalidate] file purge skipped')
  }
  return bypassed && memoryCleared
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({
      ok: false,
      message: 'Method Not Allowed. Use POST.'
    })
  }

  const expected = getExpectedRevalidationToken()
  if (!expected) {
    return res.status(503).json({
      ok: false,
      message: 'Revalidation is disabled: REVALIDATION_TOKEN not set'
    })
  }

  if (!tokensMatch(extractPresentedToken(req), expected)) {
    return res.status(401).json({ ok: false, message: 'Unauthorized' })
  }

  const resolved = resolveRevalidatePaths(req.body)
  if (resolved.error === 'too_many_paths') {
    return res.status(400).json({ ok: false, message: 'Too many paths' })
  }
  if (resolved.error) {
    return res.status(400).json({ ok: false, message: 'Invalid path' })
  }

  if (typeof res.revalidate !== 'function') {
    return res.status(501).json({
      ok: false,
      message: 'On-demand revalidation is not available'
    })
  }

  const dataCachePurged = await purgeDataCaches()

  const results = []
  for (const path of resolved.paths) {
    try {
      await res.revalidate(path)
      results.push({ path, revalidated: true })
    } catch {
      console.error('[revalidate] path failed')
      results.push({ path, revalidated: false })
    }
  }

  const revalidatedCount = results.filter(item => item.revalidated).length
  return res.status(200).json({
    ok: revalidatedCount === results.length && revalidatedCount > 0,
    message: `Revalidated ${revalidatedCount}/${results.length} paths`,
    dataCachePurged,
    results
  })
}
