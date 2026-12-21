import { describe, expect, it, vi } from 'vitest'

import {
  ADDED_SOCIAL_LINK_PLATFORMS,
  socialLinksValidator,
} from '../../../convex/lib/validators'
import {
  SOCIAL_LINK_PLATFORMS,
  normalizeHandle,
  normalizeHttpsUrl,
  normalizeSocialLinkValue,
  resolveSocialLinks,
  socialLinkDisplayLabel,
  socialLinkHref,
} from '../social-links'

describe('social links', () => {
  it('normalizes social handles from urls and @ prefixes', () => {
    expect(normalizeHandle('@builder')).toBe('builder')
    expect(normalizeHandle('https://x.com/shipper/')).toBe('shipper')
    expect(normalizeHandle('https://bsky.app/profile/dev.bsky.social')).toBe(
      'dev.bsky.social',
    )
  })

  it('normalizes website-style values to https urls', () => {
    expect(normalizeHttpsUrl('example.com/docs')).toBe(
      'https://example.com/docs',
    )
    expect(normalizeHttpsUrl('http://example.com')).toBe('https://example.com/')
    expect(normalizeHttpsUrl('javascript:alert(1)')).toBeNull()
  })

  it('builds outbound hrefs safely', () => {
    expect(
      normalizeSocialLinkValue('linkedin', 'linkedin.com/in/locatic'),
    ).toBe('https://linkedin.com/in/locatic')
    expect(socialLinkHref('github', 'octocat')).toBe(
      'https://github.com/octocat',
    )
    expect(socialLinkHref('x', 'shipper')).toBe('https://x.com/shipper')
    expect(socialLinkHref('website', 'locatic.dev')).toBe(
      'https://locatic.dev/',
    )
  })
})

it('rejects malformed hostnames even when the browser URL parser accepts and escapes them', () => {
  // Some URL implementations escape invalid hostnames instead of rejecting them.
  class LenientURL {
    protocol = 'https:'
    hostname = 'not%20a%20valid%20website'
    host = this.hostname
    pathname = '/'
    search = ''
    hash = ''
  }
  vi.stubGlobal('URL', LenientURL)
  try {
    expect(normalizeHttpsUrl('not a valid website')).toBeNull()
  } finally {
    vi.unstubAllGlobals()
  }
})

it('keeps encoded spaces in a valid path and international domain names supported', () => {
  expect(normalizeHttpsUrl('example.com/a b')).toBe('https://example.com/a%20b')
  expect(normalizeHttpsUrl('bücher.de')).toBe('https://xn--bcher-kva.de/')
})

describe('developer platform links', () => {
  it('keeps the client registry and the Convex validator in step', () => {
    expect(Object.keys(socialLinksValidator.fields).sort()).toEqual(
      ['github', ...SOCIAL_LINK_PLATFORMS].sort(),
    )
    for (const platform of ADDED_SOCIAL_LINK_PLATFORMS) {
      expect(socialLinksValidator.fields[platform].isOptional).toBe('optional')
    }
  })

  it.each([
    ['leetcode', 'https://leetcode.com/u/neal_wu/', 'neal_wu'],
    ['leetcode', 'leetcode.com/neal_wu', 'neal_wu'],
    ['codeforces', 'https://codeforces.com/profile/tourist', 'tourist'],
    ['codechef', '@gennady', 'gennady'],
    ['kaggle', 'https://www.kaggle.com/cdeotte', 'cdeotte'],
    ['huggingface', 'huggingface.co/julien-c', 'julien-c'],
    ['devto', 'https://dev.to/ben', 'ben'],
    ['medium', 'https://medium.com/@dan', 'dan'],
    ['youtube', 'https://www.youtube.com/@fireship', 'fireship'],
    ['producthunt', '@rrhoover', 'rrhoover'],
    ['mastodon', '@dev@hachyderm.io', 'dev@hachyderm.io'],
    ['mastodon', 'https://hachyderm.io/@dev', 'dev@hachyderm.io'],
    ['linkedin', 'satya-nadella', 'https://www.linkedin.com/in/satya-nadella'],
    [
      'stackoverflow',
      'stackoverflow.com/users/22656/jon-skeet',
      'https://stackoverflow.com/users/22656/jon-skeet',
    ],
  ] as const)('normalizes %s input %s', (platform, input, expected) => {
    expect(normalizeSocialLinkValue(platform, input)).toBe(expected)
  })

  it.each([
    ['leetcode', 'https://evil.example/u/neal'],
    ['kaggle', 'has spaces'],
    ['codeforces', 'https://codeforces.com/blog/entry/1'],
    ['stackoverflow', 'https://evil.example/users/1'],
    ['mastodon', 'just-a-name'],
  ] as const)('rejects %s input %s', (platform, input) => {
    expect(normalizeSocialLinkValue(platform, input)).toBeNull()
  })

  it('builds hrefs from handles and encodes stored values', () => {
    expect(socialLinkHref('leetcode', 'neal_wu')).toBe(
      'https://leetcode.com/u/neal_wu',
    )
    expect(socialLinkHref('mastodon', 'dev@hachyderm.io')).toBe(
      'https://hachyderm.io/@dev',
    )
    expect(socialLinkHref('kaggle', '../x?y')).toBe(
      'https://www.kaggle.com/..%2Fx%3Fy',
    )
    expect(socialLinkHref('stackoverflow', 'https://evil.example/u')).toBeNull()
  })

  it('labels links with the handle, host, or profile slug', () => {
    expect(socialLinkDisplayLabel('website', 'https://www.grace.dev/')).toBe(
      'grace.dev',
    )
    expect(
      socialLinkDisplayLabel('linkedin', 'https://www.linkedin.com/in/grace'),
    ).toBe('grace')
    expect(socialLinkDisplayLabel('mastodon', 'dev@hachyderm.io')).toBe(
      '@dev@hachyderm.io',
    )
    expect(
      resolveSocialLinks({ x: null, codeforces: 'tourist' }).map(
        (link) => link.platform,
      ),
    ).toEqual(['codeforces'])
  })
})
