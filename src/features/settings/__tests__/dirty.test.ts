import { describe, expect, it } from 'vitest'

import {
  getSettingsAccountStateFromForm,
  getSettingsAccountStateFromViewer,
  getSettingsDirty,
  getSettingsLinkErrors,
  type SettingsAccountFormState,
  type SettingsSocialLinks,
} from '../dirty'
import { SOCIAL_LINK_PLATFORMS } from '@/lib/social-links'

const noLinks = Object.fromEntries(
  SOCIAL_LINK_PLATFORMS.map((platform) => [platform, null]),
) as SettingsSocialLinks

const base: SettingsAccountFormState = {
  displayName: 'Avinash Changrani',
  bio: 'Building what others can imagine',
  buildStatus: 'open_to_collab',
  cityId: 'city_blr',
  links: { ...noLinks, x: 'avi' },
}

describe('getSettingsDirty', () => {
  it('is clean when every field matches the snapshot', () => {
    expect(getSettingsDirty(base, { ...base })).toBe(false)
  })

  it.each([
    ['displayName', { displayName: 'Avi' }],
    ['bio', { bio: 'changed' }],
    ['buildStatus', { buildStatus: 'building_solo' as const }],
    ['cityId', { cityId: 'city_hyd' }],
    ['cityId cleared to null', { cityId: null }],
    ['x', { links: { ...noLinks, x: 'new' } }],
    [
      'linkedin',
      {
        links: {
          ...noLinks,
          x: 'avi',
          linkedin: 'https://linkedin.com/in/avi',
        },
      },
    ],
    [
      'bluesky',
      { links: { ...noLinks, x: 'avi', bluesky: 'avi.bsky.social' } },
    ],
    [
      'website',
      { links: { ...noLinks, x: 'avi', website: 'https://avi.dev/' } },
    ],
    ['leetcode', { links: { ...noLinks, x: 'avi', leetcode: 'avi' } }],
  ])('is dirty when %s changes', (_label, patch) => {
    expect(getSettingsDirty(base, { ...base, ...patch })).toBe(true)
  })

  it('treats equivalent normalized social-link inputs as clean', () => {
    const current = getSettingsAccountStateFromForm({
      displayName: 'Avinash Changrani',
      bio: 'Building what others can imagine',
      buildStatus: 'open_to_collab',
      cityId: 'city_blr',
      links: { x: '@avi', linkedin: '', bluesky: '', website: '' },
    })

    expect(getSettingsDirty(base, current)).toBe(false)
  })

  it('treats bare urls and persisted https urls as equivalent', () => {
    const persisted: SettingsAccountFormState = {
      ...base,
      links: {
        ...base.links,
        linkedin: 'https://linkedin.com/in/avi',
        website: 'https://avi.dev/',
        codeforces: 'tourist',
      },
    }
    const current = getSettingsAccountStateFromForm({
      displayName: base.displayName,
      bio: base.bio,
      buildStatus: base.buildStatus,
      cityId: base.cityId,
      links: {
        x: '@avi',
        linkedin: 'linkedin.com/in/avi',
        website: 'avi.dev',
        codeforces: 'https://codeforces.com/profile/tourist',
      },
    })

    expect(getSettingsDirty(persisted, current)).toBe(false)
  })

  it('treats blank social fields and persisted null values as equivalent', () => {
    const current = getSettingsAccountStateFromForm({
      displayName: base.displayName,
      bio: base.bio,
      buildStatus: base.buildStatus,
      cityId: base.cityId,
      links: { x: '@avi', linkedin: '  ', kaggle: '' },
    })

    expect(getSettingsDirty(base, current)).toBe(false)
  })
})

describe('settings link validation', () => {
  it('allows blank and valid links but distinguishes malformed values from empty input', () => {
    expect(getSettingsLinkErrors({ website: '', linkedin: '  ' })).toEqual({})
    expect(
      getSettingsLinkErrors({
        website: 'example.com',
        linkedin: 'linkedin.com/in/demo',
        leetcode: 'https://leetcode.com/u/demo/',
        mastodon: '@demo@hachyderm.io',
      }),
    ).toEqual({})
    const errors = getSettingsLinkErrors({
      website: 'not a valid website',
      linkedin: 'not a valid profile',
      kaggle: 'https://evil.example/demo',
    })
    expect(errors.website).toMatch(/valid.*URL/)
    expect(errors.linkedin).toMatch(/valid.*URL/)
    expect(errors.kaggle).toMatch(/valid kaggle/)
  })
})

describe('getSettingsAccountStateFromViewer', () => {
  it('normalizes stored values the same way as the form', () => {
    const viewer = {
      displayName: '  Avinash Changrani ',
      bio: 'Building what others can imagine\n',
      buildStatus: 'open_to_collab' as const,
      cityId: 'city_blr',
      socialLinks: { x: 'https://x.com/avi' },
    }
    const initial = getSettingsAccountStateFromViewer(viewer)
    const current = getSettingsAccountStateFromForm({
      displayName: viewer.displayName,
      bio: viewer.bio,
      buildStatus: viewer.buildStatus,
      cityId: viewer.cityId,
      links: { x: viewer.socialLinks.x },
    })
    expect(initial.displayName).toBe('Avinash Changrani')
    expect(getSettingsDirty(initial, current)).toBe(false)
  })
})
