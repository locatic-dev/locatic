import { BUILD_STATUS, type BuildStatus } from '@/components/ui/status-pill'
import { SITE_URL } from '@/lib/seo'
import { SOCIAL_ICON_GLYPHS } from '@/lib/social-link-icons'
import {
  resolveSocialLinks,
  type SocialLinkPlatform,
  type SocialLinkValues,
} from '@/lib/social-links'
import { DEFAULT_THEME_ID, THEME_IDS, type ThemeId } from '@/lib/theme'

export type ProfileCardFormat = 'wide' | 'square'

export interface ProfileCardProject {
  name: string
  description: string | null
  language: string | null
  stars: number
  demoHost: string | null
}

export interface ProfileCardLanguage {
  name: string
  pct: number
}

export interface ProfileCardLink {
  platform: SocialLinkPlatform
  /** Handle or host shown beside the icon. */
  label: string
}

export interface ProfileCardContributions {
  total: number
  /** Up to 104 cells (26 columns × 4 rows) with intensity levels 0..4. */
  levels: number[]
}

export interface ProfileCardData {
  displayName: string
  githubUsername: string
  bio: string
  locationLabel: string | null
  buildStatus: string | null
  isLive: boolean
  projectsCount: number
  totalStars: number
  pinnedProjects: ProfileCardProject[]
  languages: ProfileCardLanguage[]
  contributions: ProfileCardContributions | null
  links: ProfileCardLink[]
}

export interface ProfileCardOptions {
  theme: ThemeId
  format: ProfileCardFormat
  showCity: boolean
  showHeatmap: boolean
  showRepos: boolean
  showLinks: boolean
}

export const DEFAULT_PROFILE_CARD_OPTIONS: ProfileCardOptions = {
  theme: DEFAULT_THEME_ID,
  format: 'wide',
  showCity: true,
  showHeatmap: true,
  showRepos: true,
  showLinks: true,
}

export interface ProfileCardLocationInput {
  kind: 'city' | 'region' | 'none'
  cityName?: string | null
  regionLabel?: string | null
}

export interface ProfileCardProjectInput {
  projectId: string
  repo: string
  description?: string | null
  primaryLanguage?: string | null
  lang?: string | null
  languages?: Array<{ name: string; bytes: number }>
  githubStars: number
  projectUrl?: string | null
}

export interface ProfileCardContributionsInput {
  totalContributions: number
  weeks: Array<{
    days: Array<{
      date: string
      count: number
    }>
  }>
}

const HEATMAP_COLS = 26
const HEATMAP_ROWS = 4
const HEATMAP_CELLS = HEATMAP_COLS * HEATMAP_ROWS
const MAX_CARD_PROJECTS = 3
const MAX_CARD_LANGUAGES = 4
const MAX_CARD_LINKS = 5

// Exact sRGB equivalents for Locatic's dark OKLCH design tokens (src/styles.css)
// so exported SVGs/PNGs match the in-app theme cleanly across SVG renderers.
const THEME_PALETTES: Record<
  ThemeId,
  {
    accent: string
    accentLevels: [string, string, string, string, string]
  }
> = {
  teal: {
    accent: '#2dd4e4',
    accentLevels: ['#1c1d20', '#1d4d54', '#227a85', '#28a9b7', '#2dd4e4'],
  },
  violet: {
    accent: '#b78bfa',
    accentLevels: ['#1c1d20', '#3d2f5a', '#644a94', '#8d6bc7', '#b78bfa'],
  },
  amber: {
    accent: '#e8b339',
    accentLevels: ['#1c1d20', '#4f3f1c', '#826525', '#b58c2f', '#e8b339'],
  },
}

const SVG_SURFACE = {
  bg: '#090a0b',
  chrome: '#0f1012',
  surface: '#141518',
  surfaceAlt: '#1c1d20',
  surfaceRaised: '#25262a',
  border: '#2c2d31',
  text: '#ececef',
  textMuted: '#a2a4aa',
  place: '#dfb057',
  live: '#34d37c',
} as const

const LANG_HEX: Record<string, string> = {
  Rust: '#d98a5b',
  TypeScript: '#5c9cf5',
  JavaScript: '#c9b449',
  Go: '#4cb5d9',
  Python: '#6997f2',
  Swift: '#e07a5f',
  Zig: '#d69054',
  C: '#9da1a8',
  'C++': '#e0708e',
  Ruby: '#df7569',
  Elixir: '#c47ae0',
  Haskell: '#a682e8',
  OCaml: '#d49453',
  Lua: '#7492f0',
  Kotlin: '#aa80e8',
  Svelte: '#e07c58',
  Solidity: '#d68a5c',
  Nix: '#8f8aeb',
  Shell: '#6ec47e',
  Java: '#d1a34b',
  'C#': '#65c488',
  PHP: '#888beb',
  Scala: '#df7270',
  Dart: '#45bfd1',
}

const STATUS_HEX: Record<
  string,
  { color: string; bg: string; border: string }
> = {
  building_solo: {
    color: '#88b3e8',
    bg: '#1c2430',
    border: '#32455c',
  },
  looking_for_cofounder: {
    color: '#c79ee8',
    bg: '#261f2e',
    border: '#493a59',
  },
  open_to_collab: {
    color: '#7cd4a6',
    bg: '#1b2922',
    border: '#2f4f3e',
  },
  hiring: {
    color: '#d9be75',
    bg: '#2b2619',
    border: '#52472b',
  },
  just_exploring: {
    color: '#a2a4aa',
    bg: '#1c1d20',
    border: '#2c2d31',
  },
}

const LOCATIC_MARK_PATH =
  'M12 2.2C7.45 2.2 3.8 5.85 3.8 10.4c0 5.3 6.55 10.85 7.55 11.65a1.05 1.05 0 0 0 1.3 0C13.65 21.25 20.2 15.7 20.2 10.4 20.2 5.85 16.55 2.2 12 2.2ZM10.9 7.6h2.2a1.6 1.6 0 0 1 1.5 1.5v2.2a1.6 1.6 0 0 1-1.5 1.5h-2.2a1.6 1.6 0 0 1-1.5-1.5V9.1a1.6 1.6 0 0 1 1.5-1.5Z'

export function normalizeCardTheme(value: string | null | undefined): ThemeId {
  return THEME_IDS.includes(value as ThemeId)
    ? (value as ThemeId)
    : DEFAULT_THEME_ID
}

export function normalizeCardFormat(
  value: string | null | undefined,
): ProfileCardFormat {
  return value === 'square' ? 'square' : 'wide'
}

export function formatDemoHost(url: string | null | undefined): string | null {
  if (!url) return null
  const trimmed = url.trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null
    }
    return parsed.hostname.replace(/^www\./, '') || null
  } catch {
    return null
  }
}

export function extractLocationLabel(
  location: ProfileCardLocationInput | null | undefined,
): string | null {
  if (!location || location.kind === 'none') return null
  if (location.kind === 'city') {
    const cityName = location.cityName?.trim()
    if (!cityName) return null
    return cityName.split(',')[0]?.trim() || cityName
  }
  const regionLabel = location.regionLabel?.trim()
  return regionLabel || null
}

function summarizeCardLanguages(
  projects: readonly ProfileCardProjectInput[],
): ProfileCardLanguage[] {
  const seen = new Set<string>()
  const bytesByLang = new Map<string, number>()

  for (const project of projects) {
    if (seen.has(project.projectId)) continue
    seen.add(project.projectId)

    const langs = project.languages ?? []
    if (langs.length > 0) {
      for (const language of langs) {
        if (!language.name || language.bytes <= 0) continue
        bytesByLang.set(
          language.name,
          (bytesByLang.get(language.name) ?? 0) + language.bytes,
        )
      }
    } else if (project.primaryLanguage ?? project.lang) {
      const langName = (project.primaryLanguage ?? project.lang) as string
      bytesByLang.set(langName, (bytesByLang.get(langName) ?? 0) + 1)
    }
  }

  const sorted = [...bytesByLang.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_CARD_LANGUAGES)

  const total = sorted.reduce((sum, [, bytes]) => sum + bytes, 0)
  if (total <= 0) return []

  return sorted.map(([name, bytes]) => ({
    name,
    pct: Math.max(1, Math.round((bytes / total) * 100)),
  }))
}

function sampleContributionHeatmap(
  contributions: ProfileCardContributionsInput | null | undefined,
): ProfileCardContributions | null {
  if (!contributions || contributions.weeks.length === 0) return null

  const recentWeeks = contributions.weeks.slice(-HEATMAP_COLS)
  const allCounts = recentWeeks.flatMap((week) =>
    week.days.map((day) => day.count),
  )
  const maxCount = Math.max(...allCounts, 1)

  // Condense each week's 7 days into 4 visual buckets so the 26x4 heatmap
  // reads crisply inside both 1200x630 and 900x900 cards.
  const levels: number[] = []
  const paddedWeeks: Array<Array<{ count: number }>> = []
  const padCount = Math.max(0, HEATMAP_COLS - recentWeeks.length)
  for (let i = 0; i < padCount; i++) {
    paddedWeeks.push([])
  }
  for (const week of recentWeeks) {
    paddedWeeks.push(week.days)
  }

  for (let row = 0; row < HEATMAP_ROWS; row++) {
    for (let col = 0; col < HEATMAP_COLS; col++) {
      const days = paddedWeeks[col] ?? []
      const start = Math.floor((row * 7) / HEATMAP_ROWS)
      const end = Math.floor(((row + 1) * 7) / HEATMAP_ROWS)
      let bucketMax = 0
      for (let d = start; d < end; d++) {
        bucketMax = Math.max(bucketMax, days[d]?.count ?? 0)
      }
      if (bucketMax <= 0) {
        levels.push(0)
      } else {
        const ratio = bucketMax / maxCount
        if (ratio > 0.75) levels.push(4)
        else if (ratio > 0.5) levels.push(3)
        else if (ratio > 0.25) levels.push(2)
        else levels.push(1)
      }
    }
  }

  return {
    total: contributions.totalContributions,
    levels: levels.slice(0, HEATMAP_CELLS),
  }
}

export function buildProfileCardData(args: {
  displayName: string
  githubUsername: string
  bio: string
  location: ProfileCardLocationInput | null | undefined
  buildStatus: string | null | undefined
  isLive?: boolean
  projectsCount: number
  pinnedProjects: readonly ProfileCardProjectInput[]
  recentProjects: readonly ProfileCardProjectInput[]
  contributions: ProfileCardContributionsInput | null | undefined
  socialLinks?: SocialLinkValues | null
}): ProfileCardData {
  const seenIds = new Set<string>()
  const combined: ProfileCardProjectInput[] = []
  for (const project of [...args.pinnedProjects, ...args.recentProjects]) {
    if (seenIds.has(project.projectId)) continue
    seenIds.add(project.projectId)
    combined.push(project)
  }

  const totalStars = combined.reduce(
    (sum, project) => sum + Math.max(0, project.githubStars),
    0,
  )

  const showcaseProjects: ProfileCardProject[] = combined
    .slice(0, MAX_CARD_PROJECTS)
    .map((project) => ({
      name: project.repo,
      description: project.description?.trim() || null,
      language:
        project.primaryLanguage ??
        project.lang ??
        project.languages?.[0]?.name ??
        null,
      stars: Math.max(0, project.githubStars),
      demoHost: formatDemoHost(project.projectUrl),
    }))

  return {
    displayName: args.displayName.trim() || args.githubUsername,
    githubUsername: args.githubUsername,
    bio: args.bio.trim(),
    locationLabel: extractLocationLabel(args.location),
    buildStatus: args.buildStatus ?? null,
    isLive: Boolean(args.isLive),
    projectsCount: Math.max(args.projectsCount, combined.length),
    totalStars,
    pinnedProjects: showcaseProjects,
    languages: summarizeCardLanguages(combined),
    contributions: sampleContributionHeatmap(args.contributions),
    links: resolveSocialLinks(args.socialLinks)
      .slice(0, MAX_CARD_LINKS)
      .map(({ platform, label }) => ({ platform, label })),
  }
}

export function buildProfileShareUrl(username: string): string {
  return `${SITE_URL}/u/${encodeURIComponent(username)}`
}

export function buildProfileCardSvgUrl(
  username: string,
  options: ProfileCardOptions,
): string {
  const params = new URLSearchParams()
  if (options.theme !== DEFAULT_THEME_ID) params.set('theme', options.theme)
  if (options.format !== 'wide') params.set('format', options.format)
  if (!options.showCity) params.set('city', '0')
  if (!options.showHeatmap) params.set('heatmap', '0')
  if (!options.showRepos) params.set('repos', '0')
  if (!options.showLinks) params.set('links', '0')
  const query = params.toString()
  return `${SITE_URL}/api/card/u/${encodeURIComponent(username)}${query ? `?${query}` : ''}`
}

export function buildProfileCardMarkdown(
  data: Pick<ProfileCardData, 'displayName' | 'githubUsername'>,
  options: ProfileCardOptions,
): string {
  const profileUrl = buildProfileShareUrl(data.githubUsername)
  const imageUrl = buildProfileCardSvgUrl(data.githubUsername, options)
  // Brackets, parens and backticks in a display name would end the alt
  // text or the link early in the pasted markdown.
  const name = data.displayName.replace(/[[\]()`]/g, '').trim()
  const alt = `${name || data.githubUsername} (@${data.githubUsername}) on Locatic`
  return `[![${alt}](${imageUrl})](${profileUrl})`
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function truncateText(value: string, maxChars: number): string {
  const cleaned = value.replace(/\s+/g, ' ').trim()
  if (cleaned.length <= maxChars) return cleaned
  return `${cleaned.slice(0, Math.max(0, maxChars - 1)).trimEnd()}…`
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '??'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase()
}

function formatCompactCount(count: number): string {
  if (count >= 1000) {
    return `${(count / 1000).toFixed(count >= 10_000 ? 0 : 1)}k`
  }
  return count.toLocaleString('en-US')
}

function resolveStatusBadge(status: string | null): {
  label: string
  color: string
  bg: string
  border: string
} | null {
  if (!status) return null
  const entry = BUILD_STATUS[status as BuildStatus]
  const label = entry ? entry.label : status
  const palette = STATUS_HEX[status] ?? STATUS_HEX.building_solo
  return { label, ...palette }
}

/** Approximate advance width of a Geist Mono glyph at `fontSize`. */
function monoTextWidth(text: string, fontSize: number) {
  return text.length * fontSize * 0.6
}

/**
 * Pure SVG renderer for a builder card.
 * Shared by the `/api/card/u/$username` endpoint and client-side PNG export.
 */
export function renderProfileCardSvg(
  data: ProfileCardData,
  options: ProfileCardOptions,
): string {
  const isSquare = options.format === 'square'
  const width = isSquare ? 900 : 1200
  const height = isSquare ? 900 : 630
  const pad = 40
  const cardX = pad
  const cardY = pad
  const cardW = width - pad * 2
  const cardH = height - pad * 2
  const footerH = 62
  const innerX = cardX + 36
  const innerW = cardW - 72

  const theme = THEME_PALETTES[options.theme] ?? THEME_PALETTES.teal
  const fontSans =
    "Geist, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
  const fontMono =
    "'Geist Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"

  const showCity = options.showCity && Boolean(data.locationLabel)
  const showRepos = options.showRepos && data.pinnedProjects.length > 0
  const showHeatmap = options.showHeatmap && data.contributions !== null
  const showLinks = options.showLinks && data.links.length > 0

  const parts: string[] = []
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(`${data.displayName} (@${data.githubUsername}) builder card on Locatic`)}">`,
  )

  // Canvas background & card shell
  parts.push(
    `<rect width="${width}" height="${height}" fill="${SVG_SURFACE.bg}"/>`,
  )
  parts.push(
    `<rect x="${cardX}" y="${cardY}" width="${cardW}" height="${cardH}" rx="10" fill="${SVG_SURFACE.surface}" stroke="${SVG_SURFACE.border}" stroke-width="1.5"/>`,
  )

  // Footer background + hairline
  const footerY = cardY + cardH - footerH
  parts.push(
    `<path d="M ${cardX + 1} ${footerY} H ${cardX + cardW - 1} V ${cardY + cardH - 10} Q ${cardX + cardW - 1} ${cardY + cardH - 1} ${cardX + cardW - 10} ${cardY + cardH - 1} H ${cardX + 10} Q ${cardX + 1} ${cardY + cardH - 1} ${cardX + 1} ${cardY + cardH - 10} Z" fill="${SVG_SURFACE.chrome}"/>`,
  )
  parts.push(
    `<line x1="${cardX}" y1="${footerY}" x2="${cardX + cardW}" y2="${footerY}" stroke="${SVG_SURFACE.border}" stroke-width="1"/>`,
  )

  // Top strip: Locatic pin + BUILDER CARD eyebrow + optional City pill
  const topY = cardY + 34
  parts.push(
    `<g transform="translate(${innerX}, ${topY - 14}) scale(0.95)"><path fill="${theme.accent}" fill-rule="evenodd" clip-rule="evenodd" d="${LOCATIC_MARK_PATH}"/></g>`,
  )
  parts.push(
    `<text x="${innerX + 30}" y="${topY + 2}" fill="${SVG_SURFACE.textMuted}" font-family="${fontMono}" font-size="14" font-weight="500" letter-spacing="1.2">BUILDER CARD</text>`,
  )

  if (showCity && data.locationLabel) {
    const cityText = data.locationLabel.toUpperCase()
    const cityW = Math.min(260, cityText.length * 9.5 + 34)
    const cityX = innerX + innerW - cityW
    parts.push(
      `<rect x="${cityX}" y="${topY - 17}" width="${cityW}" height="30" rx="15" fill="${SVG_SURFACE.surfaceAlt}" stroke="${SVG_SURFACE.border}" stroke-width="1"/>`,
    )
    parts.push(
      `<circle cx="${cityX + 16}" cy="${topY - 2}" r="4" fill="${SVG_SURFACE.place}"/>`,
    )
    parts.push(
      `<text x="${cityX + 28}" y="${topY + 3}" fill="${SVG_SURFACE.place}" font-family="${fontMono}" font-size="13" font-weight="500" letter-spacing="0.8">${escapeXml(truncateText(cityText, 22))}</text>`,
    )
  }

  // Identity row
  const idY = topY + 62
  const avatarR = 32
  const avatarCx = innerX + avatarR
  const avatarCy = idY + 4
  if (data.isLive) {
    parts.push(
      `<circle cx="${avatarCx}" cy="${avatarCy}" r="${avatarR + 4}" fill="none" stroke="${SVG_SURFACE.live}" stroke-width="2.5"/>`,
    )
  }
  parts.push(
    `<circle cx="${avatarCx}" cy="${avatarCy}" r="${avatarR}" fill="${SVG_SURFACE.surfaceRaised}" stroke="${SVG_SURFACE.border}" stroke-width="1.5"/>`,
  )
  parts.push(
    `<text x="${avatarCx}" y="${avatarCy + 6}" text-anchor="middle" fill="${SVG_SURFACE.text}" font-family="${fontMono}" font-size="20" font-weight="600">${escapeXml(getInitials(data.displayName))}</text>`,
  )

  const nameX = innerX + avatarR * 2 + 20
  parts.push(
    `<text x="${nameX}" y="${idY - 2}" fill="${SVG_SURFACE.text}" font-family="${fontSans}" font-size="34" font-weight="600" letter-spacing="-0.8">${escapeXml(truncateText(data.displayName, 28))}</text>`,
  )

  const handleText = `@${data.githubUsername}`
  parts.push(
    `<text x="${nameX}" y="${idY + 26}" fill="${SVG_SURFACE.textMuted}" font-family="${fontMono}" font-size="16">${escapeXml(handleText)}</text>`,
  )

  const statusBadge = resolveStatusBadge(data.buildStatus)
  if (statusBadge) {
    const statusX = nameX + handleText.length * 10 + 16
    const statusW = statusBadge.label.length * 8.6 + 28
    if (statusX + statusW <= innerX + innerW) {
      parts.push(
        `<rect x="${statusX}" y="${idY + 8}" width="${statusW}" height="26" rx="4" fill="${statusBadge.bg}" stroke="${statusBadge.border}" stroke-width="1"/>`,
      )
      parts.push(
        `<circle cx="${statusX + 12}" cy="${idY + 21}" r="3" fill="${statusBadge.color}"/>`,
      )
      parts.push(
        `<text x="${statusX + 22}" y="${idY + 25}" fill="${statusBadge.color}" font-family="${fontMono}" font-size="13">${escapeXml(statusBadge.label)}</text>`,
      )
    }
  }

  let cursorY = idY + 62
  if (data.bio) {
    const bioMax = isSquare ? 72 : 98
    parts.push(
      `<text x="${innerX}" y="${cursorY}" fill="${SVG_SURFACE.textMuted}" font-family="${fontSans}" font-size="19">${escapeXml(truncateText(data.bio, bioMax))}</text>`,
    )
    cursorY += 32
  } else {
    cursorY += 8
  }

  // Links row: platform glyph + handle, as many as fit on one line.
  if (showLinks) {
    const iconSize = 15
    const fontSize = 14
    const baseline = cursorY + 2
    let linkX = innerX
    for (const link of data.links) {
      const label = truncateText(link.label, 24)
      const itemW = iconSize + 7 + monoTextWidth(label, fontSize)
      if (linkX + itemW > innerX + innerW) break
      const glyph = SOCIAL_ICON_GLYPHS[link.platform]
      const scale = iconSize / 24
      const iconY = baseline - iconSize + 2
      parts.push(
        glyph.mode === 'fill'
          ? `<path transform="translate(${linkX} ${iconY}) scale(${scale})" fill="${SVG_SURFACE.text}" d="${glyph.path}"/>`
          : `<path transform="translate(${linkX} ${iconY}) scale(${scale})" fill="none" stroke="${SVG_SURFACE.text}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="${glyph.path}"/>`,
      )
      parts.push(
        `<text x="${linkX + iconSize + 7}" y="${baseline}" fill="${SVG_SURFACE.textMuted}" font-family="${fontMono}" font-size="${fontSize}">${escapeXml(label)}</text>`,
      )
      linkX += itemW + 22
    }
    cursorY += 30
  }

  // Pinned / shipped repos section
  if (showRepos) {
    const repos = data.pinnedProjects.slice(0, MAX_CARD_PROJECTS)
    const gap = 14
    const cols = isSquare ? 1 : repos.length
    const repoW = isSquare ? innerW : (innerW - gap * (cols - 1)) / cols
    // The links row borrows its height from the repo tiles.
    const repoH = isSquare ? (showLinks ? 88 : 96) : showLinks ? 108 : 126
    const repoGap = isSquare ? (showLinks ? 8 : 10) : 0

    repos.forEach((repo, index) => {
      const rx = isSquare ? innerX : innerX + index * (repoW + gap)
      const ry = isSquare ? cursorY + index * (repoH + repoGap) : cursorY
      parts.push(
        `<rect x="${rx}" y="${ry}" width="${repoW}" height="${repoH}" rx="6" fill="${SVG_SURFACE.bg}" stroke="${SVG_SURFACE.border}" stroke-width="1"/>`,
      )
      const maxNameChars = isSquare ? 30 : Math.max(14, Math.floor(repoW / 14))
      parts.push(
        `<text x="${rx + 16}" y="${ry + 28}" fill="${SVG_SURFACE.text}" font-family="${fontSans}" font-size="18" font-weight="600">${escapeXml(truncateText(repo.name, maxNameChars))}</text>`,
      )
      if (repo.demoHost) {
        parts.push(
          `<text x="${rx + repoW - 16}" y="${ry + 27}" text-anchor="end" fill="${theme.accent}" font-family="${fontMono}" font-size="13">↗ ${escapeXml(truncateText(repo.demoHost, 18))}</text>`,
        )
      }
      if (repo.description) {
        const descMax = isSquare ? 68 : Math.max(32, Math.floor(repoW / 8.2))
        parts.push(
          `<text x="${rx + 16}" y="${ry + (isSquare ? 52 : 56)}" fill="${SVG_SURFACE.textMuted}" font-family="${fontSans}" font-size="14">${escapeXml(truncateText(repo.description, descMax))}</text>`,
        )
      }
      const metaY = ry + repoH - (isSquare ? 14 : 18)
      if (repo.language) {
        const langFill = LANG_HEX[repo.language] ?? SVG_SURFACE.textMuted
        parts.push(
          `<circle cx="${rx + 21}" cy="${metaY - 4}" r="4.5" fill="${langFill}"/>`,
        )
        parts.push(
          `<text x="${rx + 33}" y="${metaY}" fill="${SVG_SURFACE.textMuted}" font-family="${fontMono}" font-size="13">${escapeXml(repo.language)}</text>`,
        )
      }
      if (repo.stars > 0) {
        parts.push(
          `<text x="${rx + repoW - 16}" y="${metaY}" text-anchor="end" fill="${SVG_SURFACE.textMuted}" font-family="${fontMono}" font-size="13">★ ${escapeXml(formatCompactCount(repo.stars))}</text>`,
        )
      }
    })

    cursorY += isSquare ? repos.length * (repoH + repoGap) + 12 : repoH + 26
  }

  // Bottom proof row: heatmap + language stack bar. Heights are measured so
  // the stack (stacked under the heatmap on square cards) never overlaps it
  // and the block always clears the footer.
  const hasLanguages = data.languages.length > 0
  const heatW = isSquare || !hasLanguages ? innerW : Math.round(innerW * 0.56)
  const cellGap = 4
  const stackH = hasLanguages ? 62 : 0
  const stackBelowHeatmap = isSquare && showHeatmap && hasLanguages
  // Square cards stack the language bar under the heatmap, so cells shrink
  // when the repos above leave less room; never below 12px.
  const heightBoundCell = stackBelowHeatmap
    ? Math.floor(
        (footerY - 22 - (cursorY + 6) - 24 - 22 - stackH + cellGap) /
          HEATMAP_ROWS -
          cellGap,
      )
    : 24
  const cellSize = Math.max(
    12,
    Math.min(
      24,
      heightBoundCell,
      Math.floor((heatW - cellGap * (HEATMAP_COLS - 1)) / HEATMAP_COLS),
    ),
  )
  const gridW = HEATMAP_COLS * (cellSize + cellGap) - cellGap
  const heatmapH = showHeatmap
    ? 24 + HEATMAP_ROWS * (cellSize + cellGap) - cellGap
    : 0
  const proofH = stackBelowHeatmap
    ? heatmapH + 22 + stackH
    : Math.max(heatmapH, stackH)
  const proofTopY = Math.min(cursorY + 6, footerY - 22 - proofH)

  if (showHeatmap && data.contributions) {
    parts.push(
      `<text x="${innerX}" y="${proofTopY + 12}" fill="${SVG_SURFACE.textMuted}" font-family="${fontMono}" font-size="13" letter-spacing="0.8">CONTRIBUTIONS (6M)</text>`,
    )
    parts.push(
      `<text x="${innerX + gridW}" y="${proofTopY + 12}" text-anchor="end" fill="${SVG_SURFACE.text}" font-family="${fontMono}" font-size="14" font-weight="500">${escapeXml(`${formatCompactCount(data.contributions.total)} commits`)}</text>`,
    )

    const gridY = proofTopY + 24

    for (let row = 0; row < HEATMAP_ROWS; row++) {
      for (let col = 0; col < HEATMAP_COLS; col++) {
        const level = data.contributions.levels[row * HEATMAP_COLS + col] ?? 0
        const fill = theme.accentLevels[level] ?? theme.accentLevels[0]
        const cx = innerX + col * (cellSize + cellGap)
        const cy = gridY + row * (cellSize + cellGap)
        parts.push(
          `<rect x="${cx}" y="${cy}" width="${cellSize}" height="${cellSize}" rx="3" fill="${fill}"/>`,
        )
      }
    }
  }

  if (hasLanguages) {
    const stackX =
      isSquare || !showHeatmap ? innerX : innerX + Math.round(innerW * 0.6)
    const stackW =
      isSquare || !showHeatmap ? innerW : innerW - Math.round(innerW * 0.6)
    const stackY = stackBelowHeatmap ? proofTopY + heatmapH + 22 : proofTopY

    parts.push(
      `<text x="${stackX}" y="${stackY + 12}" fill="${SVG_SURFACE.textMuted}" font-family="${fontMono}" font-size="13" letter-spacing="0.8">PRIMARY STACK</text>`,
    )

    let legendX = stackX
    const legendY = stackY + 40
    for (const lang of data.languages) {
      const fill = LANG_HEX[lang.name] ?? SVG_SURFACE.textMuted
      const itemText = `${lang.name} ${lang.pct}%`
      const itemW = itemText.length * 8.2 + 22
      if (legendX + itemW > stackX + stackW + 10) break
      parts.push(
        `<circle cx="${legendX + 5}" cy="${legendY - 4}" r="4.5" fill="${fill}"/>`,
      )
      parts.push(
        `<text x="${legendX + 15}" y="${legendY}" fill="${SVG_SURFACE.textMuted}" font-family="${fontMono}" font-size="13">${escapeXml(itemText)}</text>`,
      )
      legendX += itemW + 8
    }

    // Proportional language bar
    const barY = stackY + 56
    const barGap = 3
    const totalPct = data.languages.reduce((sum, l) => sum + l.pct, 0) || 100
    let segX = stackX
    const usableW = stackW - barGap * Math.max(0, data.languages.length - 1)
    data.languages.forEach((lang, idx) => {
      const segW = Math.max(
        10,
        idx === data.languages.length - 1
          ? stackX + stackW - segX
          : Math.round((lang.pct / totalPct) * usableW),
      )
      const fill = LANG_HEX[lang.name] ?? SVG_SURFACE.textMuted
      parts.push(
        `<rect x="${segX}" y="${barY}" width="${Math.max(4, segW)}" height="6" rx="3" fill="${fill}"/>`,
      )
      segX += segW + barGap
    })
  }

  // Footer text
  const footerTextY = footerY + 36
  const repoWord = data.projectsCount === 1 ? 'shipped repo' : 'shipped repos'
  const footerLeftParts = [
    `${formatCompactCount(data.projectsCount)} ${repoWord}`,
  ]
  if (data.totalStars > 0) {
    footerLeftParts.push(`★ ${formatCompactCount(data.totalStars)}`)
  }
  if (data.isLive) {
    footerLeftParts.push('● active 24h')
  }
  parts.push(
    `<text x="${innerX}" y="${footerTextY}" fill="${SVG_SURFACE.textMuted}" font-family="${fontMono}" font-size="14">${escapeXml(footerLeftParts.join('  ·  '))}</text>`,
  )
  parts.push(
    `<text x="${innerX + innerW}" y="${footerTextY}" text-anchor="end" fill="${theme.accent}" font-family="${fontMono}" font-size="15" font-weight="500">${escapeXml(`locatic.dev/u/${data.githubUsername}`)}</text>`,
  )

  parts.push('</svg>')
  return parts.join('')
}
