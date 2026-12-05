import { createHash, timingSafeEqual } from 'crypto'

/** Paths refreshed when the caller asks for a site-level revalidation. */
export const SITE_INDEX_PATHS = [
  '/',
  '/archive',
  '/category',
  '/tag',
  '/search'
]

export const MAX_REVALIDATE_PATHS = 20

const MAX_PATH_LENGTH = 512

/**
 * Server-only secret. Read the host environment directly so the value is
 * never copied onto the shared blog config object.
 */
export function getExpectedRevalidationToken() {
  const value = process.env.REVALIDATION_TOKEN
  if (typeof value !== 'string') return ''
  return value.trim()
}

/**
 * Accept the secret from the Authorization header or a JSON body field.
 * Query strings are ignored because they are commonly written to access logs.
 */
export function extractPresentedToken(req) {
  const header = req?.headers?.authorization
  if (typeof header === 'string') {
    const match = /^Bearer\s+(\S+)\s*$/i.exec(header)
    if (match) return match[1]
  }

  const body = req?.body
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    if (typeof body.token === 'string') return body.token.trim()
  }

  return ''
}

/**
 * Compare two strings without leaking the expected value through early length
 * or content mismatches. Hashing first keeps the comparison fixed-length.
 */
export function tokensMatch(presented, expected) {
  if (typeof presented !== 'string' || typeof expected !== 'string')
    return false
  if (!presented || !expected) return false

  const left = createHash('sha256').update(presented, 'utf8').digest()
  const right = createHash('sha256').update(expected, 'utf8').digest()
  return timingSafeEqual(left, right)
}

/**
 * Keep revalidate targets on this site. Reject absolute URLs, traversal, and
 * query strings so the handler cannot be turned into an open refresher.
 */
export function normalizeSitePath(input) {
  if (typeof input !== 'string') return null
  const trimmed = input.trim()
  if (!trimmed || trimmed.length > MAX_PATH_LENGTH) return null
  if (/[\u0000-\u001F\u007F\s\\]/.test(trimmed)) return null
  if (trimmed.includes('?') || trimmed.includes('#')) return null

  let decoded = trimmed
  for (let i = 0; i < 2; i++) {
    let next = decoded
    try {
      next = decodeURIComponent(decoded)
    } catch {
      return null
    }
    if (next === decoded) break
    decoded = next
  }

  if (!decoded || decoded.length > MAX_PATH_LENGTH) return null
  if (/[\u0000-\u001F\u007F\s\\]/.test(decoded)) return null
  if (
    decoded.includes('?') ||
    decoded.includes('#') ||
    decoded.includes('://')
  ) {
    return null
  }

  let path = decoded.startsWith('/') ? decoded : `/${decoded}`
  if (path.startsWith('//')) return null

  const segments = path.split('/')
  if (segments.some(segment => segment === '.' || segment === '..')) {
    return null
  }

  if (path.length > 1 && path.endsWith('/')) {
    path = path.slice(0, -1)
  }
  return path.startsWith('/') ? path : null
}

/**
 * @returns {{ paths: string[] } | { error: 'invalid_path' | 'too_many_paths' }}
 */
export function resolveRevalidatePaths(body) {
  const source =
    body && typeof body === 'object' && !Array.isArray(body) ? body : {}
  const requested = []

  if (typeof source.path === 'string') requested.push(source.path)
  if (Array.isArray(source.paths)) {
    for (const entry of source.paths) {
      if (typeof entry !== 'string') return { error: 'invalid_path' }
      requested.push(entry)
    }
  }
  if (source.all === true) requested.push(...SITE_INDEX_PATHS)
  if (requested.length === 0) requested.push('/')
  if (requested.length > MAX_REVALIDATE_PATHS) {
    return { error: 'too_many_paths' }
  }

  const paths = []
  for (const entry of requested) {
    const normalized = normalizeSitePath(entry)
    if (!normalized) return { error: 'invalid_path' }
    if (!paths.includes(normalized)) paths.push(normalized)
  }

  return { paths }
}
