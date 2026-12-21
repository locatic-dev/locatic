import type { Doc } from '../../../convex/_generated/dataModel'
import { Switch } from '@/components/ui/switch'
import { isProfileContributionsPublic } from '@/features/profile/state'

type PrivacySettings = Doc<'users'>['privacy']
type VisibilitySettingKey =
  | 'commentHistoryVisibility'
  | 'likedProjectsVisibility'
  | 'contributionsVisibility'
  | 'followGraphVisibility'

const VISIBILITY_SETTINGS: Array<{
  key: VisibilitySettingKey
  label: string
  desc: string
}> = [
  {
    key: 'commentHistoryVisibility',
    label: 'show comment history',
    desc: 'show your comment tab on your profile',
  },
  {
    key: 'likedProjectsVisibility',
    label: 'show liked projects',
    desc: 'show your liked tab on your profile',
  },
  {
    key: 'contributionsVisibility',
    label: 'show contributions',
    desc: 'show your contribution details on your public profile',
  },
  {
    key: 'followGraphVisibility',
    label: 'show follow graph',
    desc: 'allow people to open your followers and following lists',
  },
]

function isVisibilitySettingPublic(
  privacy: PrivacySettings,
  key: VisibilitySettingKey,
) {
  if (key === 'contributionsVisibility') {
    return isProfileContributionsPublic(privacy)
  }

  return privacy[key] === 'public'
}

export function PrivacyVisibilitySettings({
  onUpdate,
  privacy,
  settingsRowClassName,
}: {
  onUpdate: (privacy: PrivacySettings) => Promise<unknown>
  privacy: PrivacySettings
  settingsRowClassName: string
}) {
  return (
    <>
      {VISIBILITY_SETTINGS.map(({ key, label, desc }) => (
        <div key={key} className={settingsRowClassName}>
          {/* The whole text block toggles the switch: a 44px+ touch target. */}
          <label
            htmlFor={`privacy-visibility-${key}`}
            className="flex min-h-11 min-w-0 flex-1 cursor-pointer flex-col justify-center"
          >
            <span className="mb-0.5 text-label text-text">{label}</span>
            <span className="font-sans text-xs wrap-anywhere text-text-muted">
              {desc}
            </span>
          </label>
          <Switch
            id={`privacy-visibility-${key}`}
            aria-label={label}
            checked={isVisibilitySettingPublic(privacy, key)}
            onCheckedChange={async (checked) => {
              await onUpdate({
                ...privacy,
                contributionsVisibility:
                  privacy.contributionsVisibility ?? 'public',
                [key]: checked ? 'public' : 'private',
              })
            }}
          />
        </div>
      ))}
    </>
  )
}
