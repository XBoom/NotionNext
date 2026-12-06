import { createHash, timingSafeEqual } from 'crypto'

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
