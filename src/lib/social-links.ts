export const SOCIAL_LINK_PLATFORMS = [
  'x',
  'linkedin',
  'bluesky',
  'website',
  'leetcode',
  'codeforces',
  'codechef',
  'hackerrank',
  'kaggle',
  'huggingface',
  'devto',
  'hashnode',
  'medium',
  'stackoverflow',
  'producthunt',
  'peerlist',
  'youtube',
  'mastodon',
] as const

export type SocialLinkPlatform = (typeof SOCIAL_LINK_PLATFORMS)[number]
type SocialPlatform = SocialLinkPlatform | 'github'

export type SocialLinkValues = Partial<
  Record<SocialLinkPlatform, string | null>
>

type HandlePlatformConfig = {
  kind: 'handle'
  hosts: readonly string[]
  pathPrefixes: readonly string[]
  href: (handle: string) => string
}

type UrlPlatformConfig = {
  kind: 'url'
  hosts?: readonly string[]
}

type MastodonPlatformConfig = { kind: 'mastodon' }

type PlatformConfig = {
  label: string
  placeholder: string
} & (HandlePlatformConfig | UrlPlatformConfig | MastodonPlatformConfig)

const HANDLE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/
const LINKEDIN_SLUG_PATTERN = /^[A-Za-z0-9][A-Za-z0-9-]{2,99}$/

function handlePlatform(
  label: string,
  placeholder: string,
  hosts: readonly string[],
  pathPrefixes: readonly string[],
  href: (handle: string) => string,
): PlatformConfig {
  return { label, placeholder, kind: 'handle', hosts, pathPrefixes, href }
}

const PLATFORMS: Record<SocialPlatform, PlatformConfig> = {
  github: handlePlatform(
    'github',
    'username',
    ['github.com'],
    ['/'],
    (h) => `https://github.com/${h}`,
  ),
  x: handlePlatform(
    'x',
    '@username',
    ['x.com', 'twitter.com'],
    ['/'],
    (h) => `https://x.com/${h}`,
  ),
  linkedin: {
    label: 'linkedin',
    placeholder: 'linkedin.com/in/username',
    kind: 'url',
    hosts: ['linkedin.com'],
  },
  bluesky: handlePlatform(
    'bluesky',
    '@username.bsky.social',
    ['bsky.app'],
    ['/profile/'],
    (h) => `https://bsky.app/profile/${h}`,
  ),
  website: {
    label: 'website',
    placeholder: 'https://yoursite.dev',
    kind: 'url',
  },
  leetcode: handlePlatform(
    'leetcode',
    'username',
    ['leetcode.com'],
    ['/u/', '/'],
    (h) => `https://leetcode.com/u/${h}`,
  ),
  codeforces: handlePlatform(
    'codeforces',
    'handle',
    ['codeforces.com'],
    ['/profile/'],
    (h) => `https://codeforces.com/profile/${h}`,
  ),
  codechef: handlePlatform(
    'codechef',
    'username',
    ['codechef.com'],
    ['/users/'],
    (h) => `https://www.codechef.com/users/${h}`,
  ),
  hackerrank: handlePlatform(
    'hackerrank',
    'username',
    ['hackerrank.com'],
    ['/profile/', '/'],
    (h) => `https://www.hackerrank.com/profile/${h}`,
  ),
  kaggle: handlePlatform(
    'kaggle',
    'username',
    ['kaggle.com'],
    ['/'],
    (h) => `https://www.kaggle.com/${h}`,
  ),
  huggingface: handlePlatform(
    'hugging face',
    'username',
    ['huggingface.co'],
    ['/'],
    (h) => `https://huggingface.co/${h}`,
  ),
  devto: handlePlatform(
    'dev.to',
    'username',
    ['dev.to'],
    ['/'],
    (h) => `https://dev.to/${h}`,
  ),
  hashnode: handlePlatform(
    'hashnode',
    '@username',
    ['hashnode.com'],
    ['/@'],
    (h) => `https://hashnode.com/@${h}`,
  ),
  medium: handlePlatform(
    'medium',
    '@username',
    ['medium.com'],
    ['/@'],
    (h) => `https://medium.com/@${h}`,
  ),
  stackoverflow: {
    label: 'stack overflow',
    placeholder: 'stackoverflow.com/users/123/username',
    kind: 'url',
    hosts: ['stackoverflow.com'],
  },
  producthunt: handlePlatform(
    'product hunt',
    '@username',
    ['producthunt.com'],
    ['/@'],
    (h) => `https://www.producthunt.com/@${h}`,
  ),
  peerlist: handlePlatform(
    'peerlist',
    'username',
    ['peerlist.io'],
    ['/'],
    (h) => `https://peerlist.io/${h}`,
  ),
  youtube: handlePlatform(
    'youtube',
    '@channel',
    ['youtube.com'],
    ['/@'],
    (h) => `https://www.youtube.com/@${h}`,
  ),
  mastodon: {
    label: 'mastodon',
    placeholder: '@you@mastodon.social',
    kind: 'mastodon',
  },
}

export function socialPlatformLabel(platform: SocialLinkPlatform) {
  return PLATFORMS[platform].label
}

export function socialPlatformPlaceholder(platform: SocialLinkPlatform) {
  return PLATFORMS[platform].placeholder
}

export function isSocialLinkPlatform(
  value: string,
): value is SocialLinkPlatform {
  return (SOCIAL_LINK_PLATFORMS as readonly string[]).includes(value)
}

function normalizeTrimmed(value: string) {
  return value.trim()
}

function isHostOf(host: string, domains: readonly string[]) {
  const lower = host.toLowerCase()
  return domains.some(
    (domain) => lower === domain || lower.endsWith(`.${domain}`),
  )
}

export function normalizeHandle(value: string) {
  const trimmed = normalizeTrimmed(value)
  if (!trimmed) return null

  return trimmed
    .replace(/^https?:\/\/(www\.)?(x|twitter)\.com\//i, '')
    .replace(/^https?:\/\/(www\.)?bsky\.app\/profile\//i, '')
    .replace(/^@/, '')
    .replace(/\/+$/, '')
}

export function normalizeHttpsUrl(value: string) {
  const trimmed = normalizeTrimmed(value)
  if (!trimmed) return null

  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`

  try {
    const url = new URL(withProtocol)
    if (
      (url.protocol !== 'https:' && url.protocol !== 'http:') ||
      /[\s%]/.test(url.hostname)
    ) {
      return null
    }

    return `https://${url.host}${url.pathname}${url.search}${url.hash}`
  } catch {
    return null
  }
}

function extractHandle(config: HandlePlatformConfig, value: string) {
  const trimmed = normalizeTrimmed(value)
  if (!trimmed) return null

  const looksLikeUrl =
    /^https?:\/\//i.test(trimmed) ||
    config.hosts.some((host) =>
      trimmed
        .toLowerCase()
        .replace(/^www\./, '')
        .startsWith(`${host}/`),
    )

  if (looksLikeUrl) {
    const href = normalizeHttpsUrl(trimmed)
    if (!href) return null
    const url = new URL(href)
    if (!isHostOf(url.hostname, config.hosts)) return null
    const path = url.pathname.replace(/\/+$/, '')
    for (const prefix of config.pathPrefixes) {
      if (path.toLowerCase().startsWith(prefix.toLowerCase())) {
        const rest = path.slice(prefix.length)
        const handle = rest.split('/')[0] ?? ''
        if (HANDLE_PATTERN.test(handle)) return handle
      }
    }
    return null
  }

  const handle = trimmed.replace(/^@/, '').replace(/\/+$/, '')
  return HANDLE_PATTERN.test(handle) ? handle : null
}

function normalizeMastodon(value: string) {
  const trimmed = normalizeTrimmed(value)
  if (!trimmed) return null

  const handleMatch =
    /^@?([A-Za-z0-9_]{1,30})@([A-Za-z0-9.-]+\.[A-Za-z]{2,})$/.exec(trimmed)
  if (handleMatch) {
    return `${handleMatch[1]}@${handleMatch[2].toLowerCase()}`
  }

  const href = normalizeHttpsUrl(trimmed)
  if (!href) return null
  const url = new URL(href)
  const pathMatch = /^\/@([A-Za-z0-9_]{1,30})\/?$/.exec(url.pathname)
  if (!pathMatch || !url.hostname.includes('.')) return null
  return `${pathMatch[1]}@${url.hostname.toLowerCase()}`
}

export function normalizeSocialLinkValue(
  platform: SocialPlatform,
  value: string,
) {
  if (platform === 'x' || platform === 'bluesky' || platform === 'github') {
    return normalizeHandle(value)
  }

  const config = PLATFORMS[platform]
  if (config.kind === 'handle') return extractHandle(config, value)
  if (config.kind === 'mastodon') return normalizeMastodon(value)

  const trimmed = normalizeTrimmed(value)
  const linkedinSlug = trimmed.replace(/^@/, '')
  if (platform === 'linkedin' && LINKEDIN_SLUG_PATTERN.test(linkedinSlug)) {
    return `https://www.linkedin.com/in/${linkedinSlug}`
  }

  const href = normalizeHttpsUrl(trimmed)
  if (!href) return null
  if (config.hosts && !isHostOf(new URL(href).hostname, config.hosts)) {
    return null
  }
  return href
}

export function socialLinkHref(
  platform: SocialPlatform,
  value: string | null | undefined,
) {
  if (!value) return null

  const config = PLATFORMS[platform]
  if (config.kind === 'handle') {
    return config.href(encodeURIComponent(value))
  }

  if (config.kind === 'mastodon') {
    const normalized = normalizeMastodon(value)
    if (!normalized) return null
    const [user, host] = normalized.split('@')
    return `https://${host}/@${user}`
  }

  const href = normalizeHttpsUrl(value)
  if (href && config.hosts && !isHostOf(new URL(href).hostname, config.hosts)) {
    return null
  }
  return href
}

export function socialLinkDisplayLabel(
  platform: SocialLinkPlatform,
  value: string | null | undefined,
) {
  const href = socialLinkHref(platform, value)
  if (!href || !value) return null

  const config = PLATFORMS[platform]
  if (config.kind === 'handle') return value
  if (config.kind === 'mastodon') return `@${normalizeMastodon(value)}`

  const url = new URL(href)
  const host = url.hostname.replace(/^www\./, '')
  if (platform === 'website') {
    const path = url.pathname.replace(/\/+$/, '')
    return path ? `${host}${path}` : host
  }

  const segments = url.pathname.split('/').filter(Boolean)
  return segments.at(-1) ?? host
}

export type ResolvedSocialLink = {
  platform: SocialLinkPlatform
  href: string
  label: string
}

export function resolveSocialLinks(
  links: SocialLinkValues | null | undefined,
): ResolvedSocialLink[] {
  if (!links) return []
  return SOCIAL_LINK_PLATFORMS.flatMap((platform) => {
    const value = links[platform]
    const href = socialLinkHref(platform, value)
    const label = socialLinkDisplayLabel(platform, value)
    return href && label ? [{ platform, href, label }] : []
  })
}
