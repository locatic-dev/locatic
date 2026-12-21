import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PROFILE_CARD_OPTIONS,
  buildProfileCardData,
  buildProfileCardMarkdown,
  buildProfileCardSvgUrl,
  formatDemoHost,
  normalizeCardFormat,
  normalizeCardTheme,
  renderProfileCardSvg,
} from '@/lib/profile-card'

const sampleContributions = {
  totalContributions: 642,
  weeks: Array.from({ length: 26 }, (_, weekIndex) => ({
    days: Array.from({ length: 7 }, (__, dayIndex) => ({
      date: `2026-01-${String(((weekIndex + dayIndex) % 28) + 1).padStart(2, '0')}`,
      count: (weekIndex + dayIndex) % 5,
    })),
  })),
}

describe('profile-card helpers', () => {
  it('extracts safe http/https demo hostnames and rejects unsafe schemes', () => {
    expect(formatDemoHost('https://www.kvlite.dev/playground')).toBe(
      'kvlite.dev',
    )
    expect(formatDemoHost('http://tracegrid.sh')).toBe('tracegrid.sh')
    expect(formatDemoHost('javascript:alert(1)')).toBeNull()
    expect(formatDemoHost('not a url')).toBeNull()
    expect(formatDemoHost(null)).toBeNull()
  })

  it('normalizes card theme and format query values', () => {
    expect(normalizeCardTheme('violet')).toBe('violet')
    expect(normalizeCardTheme('amber')).toBe('amber')
    expect(normalizeCardTheme('unknown')).toBe('teal')
    expect(normalizeCardFormat('square')).toBe('square')
    expect(normalizeCardFormat('other')).toBe('wide')
  })

  it('builds card data honoring location disclosure and deduplicating repos', () => {
    const data = buildProfileCardData({
      bio: '  Systems & devtools  ',
      buildStatus: 'open_to_collab',
      contributions: sampleContributions,
      displayName: 'Riyaan Khan',
      githubUsername: 'riyaan',
      isLive: true,
      location: {
        kind: 'city',
        cityName: 'Hyderabad, Telangana, India',
      },
      pinnedProjects: [
        {
          projectId: 'p1',
          repo: 'kvlite',
          description: 'Embedded KV store',
          primaryLanguage: 'Rust',
          languages: [
            { name: 'Rust', bytes: 8000 },
            { name: 'TypeScript', bytes: 2000 },
          ],
          githubStars: 284,
          projectUrl: 'https://kvlite.dev',
        },
      ],
      projectsCount: 3,
      recentProjects: [
        {
          projectId: 'p1',
          repo: 'kvlite',
          description: 'Embedded KV store',
          primaryLanguage: 'Rust',
          languages: [{ name: 'Rust', bytes: 8000 }],
          githubStars: 284,
        },
        {
          projectId: 'p2',
          repo: 'tracegrid',
          description: 'Trace viewer',
          primaryLanguage: 'TypeScript',
          languages: [{ name: 'TypeScript', bytes: 5000 }],
          githubStars: 96,
        },
      ],
    })

    expect(data.locationLabel).toBe('Hyderabad')
    expect(data.pinnedProjects).toHaveLength(2)
    expect(data.pinnedProjects[0]?.demoHost).toBe('kvlite.dev')
    expect(data.totalStars).toBe(380)
    expect(data.languages[0]?.name).toBe('Rust')
    expect(data.contributions?.total).toBe(642)
    expect(data.contributions?.levels).toHaveLength(104)
  })

  it('handles sparse profiles without bio, city, repos, or contributions', () => {
    const data = buildProfileCardData({
      bio: '',
      buildStatus: 'just_exploring',
      contributions: null,
      displayName: '',
      githubUsername: 'maya',
      location: { kind: 'none' },
      pinnedProjects: [],
      projectsCount: 0,
      recentProjects: [],
    })

    expect(data.displayName).toBe('maya')
    expect(data.locationLabel).toBeNull()
    expect(data.pinnedProjects).toEqual([])
    expect(data.contributions).toBeNull()
  })

  it('formats live SVG card URLs and README markdown snippets', () => {
    const url = buildProfileCardSvgUrl('riyaan', {
      ...DEFAULT_PROFILE_CARD_OPTIONS,
      theme: 'violet',
      format: 'square',
      showCity: false,
    })
    expect(url).toBe(
      'https://locatic.dev/api/card/u/riyaan?theme=violet&format=square&city=0',
    )

    const md = buildProfileCardMarkdown(
      { displayName: 'Riyaan Khan', githubUsername: 'riyaan' },
      DEFAULT_PROFILE_CARD_OPTIONS,
    )
    expect(md).toBe(
      '[![Riyaan Khan (@riyaan) on Locatic](https://locatic.dev/api/card/u/riyaan)](https://locatic.dev/u/riyaan)',
    )
  })

  it('keeps markdown intact for display names with brackets', () => {
    const md = buildProfileCardMarkdown(
      { displayName: 'Ri[y]aan `(dev)`', githubUsername: 'riyaan' },
      DEFAULT_PROFILE_CARD_OPTIONS,
    )
    expect(md).toBe(
      '[![Riyaan dev (@riyaan) on Locatic](https://locatic.dev/api/card/u/riyaan)](https://locatic.dev/u/riyaan)',
    )
  })

  it('renders escaped SVG cards in both wide and square formats', () => {
    const data = buildProfileCardData({
      bio: 'Building <fast> & reliable tools',
      buildStatus: 'open_to_collab',
      contributions: sampleContributions,
      displayName: 'Ada & Friends',
      githubUsername: 'ada',
      isLive: true,
      location: { kind: 'region', regionLabel: 'Karnataka, India' },
      pinnedProjects: [
        {
          projectId: 'p1',
          repo: 'tiles',
          description: 'Vector <map> tiles',
          primaryLanguage: 'Rust',
          languages: [{ name: 'Rust', bytes: 1000 }],
          githubStars: 42,
        },
      ],
      projectsCount: 1,
      recentProjects: [],
    })

    const wideSvg = renderProfileCardSvg(data, DEFAULT_PROFILE_CARD_OPTIONS)
    expect(wideSvg).toContain('width="1200" height="630"')
    expect(wideSvg).toContain('Ada &amp; Friends')
    expect(wideSvg).toContain('Building &lt;fast&gt; &amp; reliable tools')
    expect(wideSvg).toContain('KARNATAKA, INDIA')
    expect(wideSvg).toContain('locatic.dev/u/ada')

    const squareSvg = renderProfileCardSvg(data, {
      theme: 'amber',
      format: 'square',
      showCity: false,
      showHeatmap: false,
      showRepos: true,
      showLinks: true,
    })
    expect(squareSvg).toContain('width="900" height="900"')
    expect(squareSvg).not.toContain('KARNATAKA, INDIA')
    expect(squareSvg).not.toContain('CONTRIBUTIONS (6M)')
  })
})

describe('builder card links', () => {
  const base = {
    bio: '',
    buildStatus: null,
    contributions: null,
    displayName: 'Grace',
    githubUsername: 'grace',
    location: { kind: 'none' as const },
    pinnedProjects: [],
    projectsCount: 0,
    recentProjects: [],
  }

  it('resolves only safe links, in registry order, capped for the card', () => {
    const data = buildProfileCardData({
      ...base,
      socialLinks: {
        website: 'javascript:alert(1)',
        kaggle: 'grace',
        x: 'gracehopper',
        linkedin: 'https://evil.example/in/grace',
        codeforces: 'grace_cf',
      },
    })
    expect(data.links).toEqual([
      { platform: 'x', label: 'gracehopper' },
      { platform: 'codeforces', label: 'grace_cf' },
      { platform: 'kaggle', label: 'grace' },
    ])
  })

  it('renders link handles into the SVG and omits them when hidden', () => {
    const data = buildProfileCardData({
      ...base,
      socialLinks: { leetcode: 'grace<lc>' },
    })
    // Handles that fail validation at input time are still escaped on render.
    const svg = renderProfileCardSvg(data, DEFAULT_PROFILE_CARD_OPTIONS)
    expect(svg).toContain('grace&lt;lc&gt;')
    expect(svg).toContain('BUILDER CARD')
    expect(svg).not.toContain('PROOF OF WORK')

    const hidden = renderProfileCardSvg(data, {
      ...DEFAULT_PROFILE_CARD_OPTIONS,
      showLinks: false,
    })
    expect(hidden).not.toContain('grace&lt;lc&gt;')
    expect(
      buildProfileCardSvgUrl('grace', {
        ...DEFAULT_PROFILE_CARD_OPTIONS,
        showLinks: false,
      }),
    ).toBe('https://locatic.dev/api/card/u/grace?links=0')
  })
})
