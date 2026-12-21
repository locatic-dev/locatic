// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ProfileShareCardDialog } from '@/features/profile/profile-share-card-dialog'
import { buildProfileCardData } from '@/lib/profile-card'

const mocks = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))

vi.mock('next-themes', () => ({
  useTheme: () => ({ theme: 'teal' }),
}))

vi.mock('sonner', () => ({
  toast: {
    success: mocks.toastSuccess,
    error: mocks.toastError,
  },
}))

const sampleData = buildProfileCardData({
  bio: 'Building local-first databases and tiny CLIs.',
  buildStatus: 'open_to_collab',
  contributions: {
    totalContributions: 512,
    weeks: Array.from({ length: 26 }, () => ({
      days: Array.from({ length: 7 }, () => ({ date: '2026-01-01', count: 2 })),
    })),
  },
  displayName: 'Riyaan Khan',
  githubUsername: 'riyaan',
  isLive: true,
  location: { kind: 'city', cityName: 'Hyderabad, India' },
  pinnedProjects: [
    {
      projectId: 'p1',
      repo: 'kvlite',
      description: 'Embedded Rust KV store',
      primaryLanguage: 'Rust',
      languages: [{ name: 'Rust', bytes: 4000 }],
      githubStars: 284,
      projectUrl: 'https://kvlite.dev',
    },
  ],
  projectsCount: 2,
  recentProjects: [],
  socialLinks: {
    x: 'riyaan',
    leetcode: 'riyaan_k',
    website: 'https://riyaan.dev',
  },
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('ProfileShareCardDialog', () => {
  it('opens the card preview and lets the user switch theme, format, and section toggles', () => {
    render(<ProfileShareCardDialog avatarUrl={null} data={sampleData} />)

    fireEvent.click(screen.getByRole('button', { name: 'builder card' }))

    expect(screen.getByRole('heading', { name: 'builder card' })).toBeTruthy()
    expect(screen.queryByText(/proof of work/i)).toBeNull()
    expect(screen.getByText('Riyaan Khan')).toBeTruthy()
    expect(screen.getByText('Hyderabad')).toBeTruthy()
    expect(screen.getByText('kvlite')).toBeTruthy()

    const violetButton = screen.getByRole('button', { name: 'violet' })
    fireEvent.click(violetButton)
    expect(violetButton.getAttribute('aria-pressed')).toBe('true')

    const squareButton = screen.getByRole('button', { name: 'square 1:1' })
    fireEvent.click(squareButton)
    expect(squareButton.getAttribute('aria-pressed')).toBe('true')

    const cityToggle = screen.getByRole('button', { name: 'city' })
    expect(cityToggle.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(cityToggle)
    expect(cityToggle.getAttribute('aria-pressed')).toBe('false')
    expect(screen.queryByText('Hyderabad')).toBeNull()
  })

  it('copies the profile link and README markdown snippet', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.assign(navigator, { clipboard: { writeText } })

    render(<ProfileShareCardDialog avatarUrl={null} data={sampleData} />)
    fireEvent.click(screen.getByRole('button', { name: 'builder card' }))

    fireEvent.click(screen.getByRole('button', { name: 'copy link' }))
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith('https://locatic.dev/u/riyaan'),
    )

    fireEvent.click(screen.getByRole('button', { name: 'copy README md' }))
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith(
        '[![Riyaan Khan (@riyaan) on Locatic](https://locatic.dev/api/card/u/riyaan)](https://locatic.dev/u/riyaan)',
      ),
    )
  })

  it('scopes the chosen theme to the card preview', () => {
    render(<ProfileShareCardDialog avatarUrl={null} data={sampleData} />)
    fireEvent.click(screen.getByRole('button', { name: 'builder card' }))

    const card = screen.getByText('Riyaan Khan').closest('article')
    expect(card?.getAttribute('data-theme')).toBe('teal')
    fireEvent.click(screen.getByRole('button', { name: 'amber' }))
    expect(card?.getAttribute('data-theme')).toBe('amber')
  })

  it('shows links with handles and lets the user hide them', () => {
    render(<ProfileShareCardDialog avatarUrl={null} data={sampleData} />)
    fireEvent.click(screen.getByRole('button', { name: 'builder card' }))

    const links = screen.getByRole('list', { name: 'Links' })
    expect(links.textContent).toContain('riyaan_k')
    expect(links.textContent).toContain('riyaan.dev')

    fireEvent.click(screen.getByRole('button', { name: 'links' }))
    expect(screen.queryByRole('list', { name: 'Links' })).toBeNull()
  })

  it('offers share links below the card', () => {
    render(<ProfileShareCardDialog avatarUrl={null} data={sampleData} />)
    fireEvent.click(screen.getByRole('button', { name: 'builder card' }))

    const share = screen.getByRole('region', { name: 'share' })
    const xLink = share.querySelector('a[href^="https://x.com/intent/post"]')
    expect(xLink?.getAttribute('href')).toContain(
      encodeURIComponent('https://locatic.dev/u/riyaan'),
    )
    expect(
      share.querySelector(
        'a[href^="https://www.linkedin.com/sharing/share-offsite/"]',
      ),
    ).toBeTruthy()
  })
})
