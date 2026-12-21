import type { BuildStatus } from '@/components/ui/status-pill'
import {
  SOCIAL_LINK_PLATFORMS,
  normalizeSocialLinkValue,
  socialPlatformLabel,
  type SocialLinkPlatform,
  type SocialLinkValues,
} from '@/lib/social-links'

export type SettingsSocialLinks = Record<SocialLinkPlatform, string | null>

/** The editable account-form fields, normalized for a stable dirty comparison. */
export type SettingsAccountFormState = {
  displayName: string
  bio: string
  buildStatus: BuildStatus
  cityId: string | null
  links: SettingsSocialLinks
}

type SettingsAccountViewerSnapshot = {
  displayName: string
  bio: string
  buildStatus: BuildStatus
  cityId: string | null
  socialLinks: SocialLinkValues
}

export type SettingsAccountFormInput = {
  displayName: string
  bio: string
  buildStatus: BuildStatus
  cityId: string | null
  /** Raw text per platform; a missing platform counts as empty. */
  links: Partial<Record<SocialLinkPlatform, string>>
}

function mapPlatforms<T>(
  build: (platform: SocialLinkPlatform) => T,
): Record<SocialLinkPlatform, T> {
  return Object.fromEntries(
    SOCIAL_LINK_PLATFORMS.map((platform) => [platform, build(platform)]),
  ) as Record<SocialLinkPlatform, T>
}

export function getSettingsAccountStateFromViewer(
  viewer: SettingsAccountViewerSnapshot,
): SettingsAccountFormState {
  return {
    // Normalized like the form side, so a stored value the form would
    // rewrite (a padded name, a profile URL kept as a username) is not
    // reported as an unsaved change.
    displayName: viewer.displayName.trim(),
    bio: viewer.bio.trim(),
    buildStatus: viewer.buildStatus,
    cityId: viewer.cityId ? String(viewer.cityId) : null,
    links: mapPlatforms((platform) =>
      normalizeSocialLinkValue(platform, viewer.socialLinks[platform] ?? ''),
    ),
  }
}

export function getSettingsAccountStateFromForm(
  form: SettingsAccountFormInput,
): SettingsAccountFormState {
  return {
    displayName: form.displayName.trim(),
    bio: form.bio.trim(),
    buildStatus: form.buildStatus,
    cityId: form.cityId ? String(form.cityId) : null,
    links: mapPlatforms((platform) =>
      normalizeSocialLinkValue(platform, form.links[platform] ?? ''),
    ),
  }
}

/**
 * Pure dirty check for the account settings form: true when any field differs
 * from the persisted snapshot. Kept side-effect free so it is trivially testable
 * and so the sticky save bar / unsaved-changes guard share one source of truth.
 */
export function getSettingsDirty(
  initial: SettingsAccountFormState,
  current: SettingsAccountFormState,
): boolean {
  return (
    initial.displayName !== current.displayName ||
    initial.bio !== current.bio ||
    initial.buildStatus !== current.buildStatus ||
    initial.cityId !== current.cityId ||
    SOCIAL_LINK_PLATFORMS.some(
      (platform) => initial.links[platform] !== current.links[platform],
    )
  )
}

/** A message per platform whose non-empty input could not be normalized. */
export function getSettingsLinkErrors(
  links: Partial<Record<SocialLinkPlatform, string>>,
): Partial<Record<SocialLinkPlatform, string>> {
  const errors: Partial<Record<SocialLinkPlatform, string>> = {}
  for (const platform of SOCIAL_LINK_PLATFORMS) {
    const raw = links[platform]?.trim()
    if (!raw || normalizeSocialLinkValue(platform, raw)) continue
    errors[platform] =
      platform === 'website'
        ? 'Enter a valid website URL, such as https://example.com.'
        : platform === 'linkedin'
          ? 'Enter a valid LinkedIn URL.'
          : `Enter a valid ${socialPlatformLabel(platform)} username or profile URL.`
  }
  return errors
}

/** The settings form state as the `updateProfile` mutation stores it. */
export function toStoredSocialLinks(
  githubUsername: string,
  links: SettingsSocialLinks,
) {
  return { github: githubUsername, ...links }
}
