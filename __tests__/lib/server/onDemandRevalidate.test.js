import fs from 'fs'
import path from 'path'
import {
  extractPresentedToken,
  getExpectedRevalidationToken,
  tokensMatch
} from '@/lib/server/onDemandRevalidate'

const TOKEN = 'test-token'

describe('onDemandRevalidate', () => {
  const original = process.env.REVALIDATION_TOKEN

  afterEach(() => {
    if (original === undefined) delete process.env.REVALIDATION_TOKEN
    else process.env.REVALIDATION_TOKEN = original
  })

  it('reads only a trimmed environment value', () => {
    delete process.env.REVALIDATION_TOKEN
    expect(getExpectedRevalidationToken()).toBe('')
    process.env.REVALIDATION_TOKEN = `  ${TOKEN}  `
    expect(getExpectedRevalidationToken()).toBe(TOKEN)
  })

  it('compares tokens without treating different lengths as a match', () => {
    expect(tokensMatch(TOKEN, TOKEN)).toBe(true)
    expect(tokensMatch(`${TOKEN}-no`, TOKEN)).toBe(false)
    expect(tokensMatch('', TOKEN)).toBe(false)
    expect(tokensMatch(TOKEN, '')).toBe(false)
  })

  it('reads the header or the body field and ignores the query string', () => {
    expect(
      extractPresentedToken({
        headers: { authorization: `Bearer ${TOKEN}` },
        query: { token: 'from-query' },
        body: { token: 'from-body' }
      })
    ).toBe(TOKEN)

    expect(
      extractPresentedToken({
        headers: { authorization: `bearer ${TOKEN}` },
        query: { token: 'from-query' },
        body: {}
      })
    ).toBe(TOKEN)

    expect(
      extractPresentedToken({
        headers: {},
        query: { token: TOKEN },
        body: { token: ` ${TOKEN} ` }
      })
    ).toBe(TOKEN)

    expect(
      extractPresentedToken({
        headers: {},
        query: { token: TOKEN },
        body: {}
      })
    ).toBe('')
  })

  it('does not reference the secret from the shared blog config or env example', () => {
    const root = process.cwd()
    const blogConfig = fs.readFileSync(
      path.join(root, 'blog.config.js'),
      'utf8'
    )
    const example = fs.readFileSync(path.join(root, '.env.example'), 'utf8')
    expect(blogConfig).not.toMatch(/process\.env\.REVALIDATION_TOKEN/)
    expect(example).not.toMatch(/REVALIDATION_TOKEN=/)
  })
})
