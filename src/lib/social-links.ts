/**
 * Social and developer-platform links a builder can add to their profile.
 *
 * One registry drives input normalization, safe outbound hrefs, the short
 * label shown next to each icon (profile, builder card) and the settings form.
 * Stored values are handles for handle-based platforms and https URLs for the
 * rest; hrefs are always rebuilt from the registry so a stored value can never
 * become a script or off-platform link.
 */

/** Platforms a member can add, in display order. GitHub is verified and separate. */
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
  /** Hosts whose profile URLs are accepted and reduced to the handle. */
  hosts: readonly string[]
  /** Path prefix before the handle on those hosts, e.g. `/u/` or `/@`. */
  pathPrefixes: readonly string[]
  href: (handle: string) => string
}

type UrlPlatformConfig = {
  kind: 'url'
  /** When set, only URLs on these hosts (or their subdomains) are allowed. */
  hosts?: readonly string[]
}

type MastodonPlatformConfig = { kind: 'mastodon' }

type PlatformConfig = {
  label: string
  placeholder: string
} & (HandlePlatformConfig | UrlPlatformConfig | MastodonPlatformConfig)

// Handles on every supported platform fit this; anything else (spaces,
// slashes, query strings) is rejected at input time.
const HANDLE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/
// LinkedIn custom profile slugs: letters, digits and hyphens only.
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

/** `host` is `domain` itself or one of its subdomains (`www.`, `in.`, …). */
function isHostOf(host: string, domains: readonly string[]) {
  const lower = host.toLowerCase()
  return domains.some(
    (domain) => lower === domain || lower.endsWith(`.${domain}`),
  )
}

/** Legacy loose handle cleanup for X and Bluesky values. */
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

/** Reduces a pasted profile URL (or `@handle`) to the bare handle. */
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

/** `user@instance.social`, from `@user@instance.social` or `https://instance.social/@user`. */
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

/**
 * Normalizes what a member typed into the stored form: a bare handle, an
 * https URL, or `user@instance` for Mastodon. Null when empty or invalid.
 */
export function normalizeSocialLinkValue(
  platform: SocialPlatform,
  value: string,
) {
  // X and Bluesky keep their historical loose handle behavior.
  if (platform === 'x' || platform === 'bluesky' || platform === 'github') {
    return normalizeHandle(value)
  }

  const config = PLATFORMS[platform]
  if (config.kind === 'handle') return extractHandle(config, value)
  if (config.kind === 'mastodon') return normalizeMastodon(value)

  const trimmed = normalizeTrimmed(value)
  // A bare LinkedIn slug is the common paste; expand it to the profile URL.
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

/** Safe outbound href for a stored value, or null when it cannot be trusted. */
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
  // A platform icon must not front an arbitrary site.
  if (href && config.hosts && !isHostOf(new URL(href).hostname, config.hosts)) {
    return null
  }
  return href
}

/**
 * Short text shown beside a platform icon: the handle, the site host, or the
 * last meaningful path segment of a profile URL.
 */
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

  // linkedin.com/in/<slug>, stackoverflow.com/users/<id>/<slug>
  const segments = url.pathname.split('/').filter(Boolean)
  return segments.at(-1) ?? host
}

export type ResolvedSocialLink = {
  platform: SocialLinkPlatform
  href: string
  label: string
}

/** Every link with a safe href, in registry order. */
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
