import { useEffect, useRef, useState } from 'react'
import { CONTENT_LIMITS } from '../../../convex/lib/content_limits'
import { Input } from '@/components/ui/input'
import { SocialIcon } from '@/components/ui/social-icon'
import { Plus, X } from '@/lib/icons'
import {
  SOCIAL_LINK_PLATFORMS,
  socialPlatformLabel,
  socialPlatformPlaceholder,
  type SocialLinkPlatform,
} from '@/lib/social-links'
import { cn } from '@/lib/utils'

/** Always listed in settings; every other platform is added on demand. */
const CORE_PLATFORMS: ReadonlySet<SocialLinkPlatform> = new Set([
  'x',
  'linkedin',
  'bluesky',
  'website',
])

export type SocialLinkInputs = Partial<Record<SocialLinkPlatform, string>>

export function SocialLinkFields({
  values,
  errors,
  onChange,
  fieldClassName,
  labelClassName,
}: {
  values: SocialLinkInputs
  errors: Partial<Record<SocialLinkPlatform, string>>
  onChange: (platform: SocialLinkPlatform, value: string) => void
  fieldClassName?: string
  labelClassName?: string
}) {
  // Platforms added this session stay visible while their field is empty.
  const [added, setAdded] = useState<ReadonlySet<SocialLinkPlatform>>(
    () => new Set(),
  )
  const [focusPlatform, setFocusPlatform] = useState<SocialLinkPlatform | null>(
    null,
  )
  const inputRefs = useRef(new Map<SocialLinkPlatform, HTMLInputElement>())

  useEffect(() => {
    if (!focusPlatform) return
    inputRefs.current.get(focusPlatform)?.focus()
    setFocusPlatform(null)
  }, [focusPlatform])

  const isVisible = (platform: SocialLinkPlatform) =>
    CORE_PLATFORMS.has(platform) ||
    added.has(platform) ||
    Boolean(values[platform]?.trim())

  const visible = SOCIAL_LINK_PLATFORMS.filter(isVisible)
  const addable = SOCIAL_LINK_PLATFORMS.filter((p) => !isVisible(p))

  const addPlatform = (platform: SocialLinkPlatform) => {
    setAdded((current) => new Set(current).add(platform))
    setFocusPlatform(platform)
  }

  const removePlatform = (platform: SocialLinkPlatform) => {
    setAdded((current) => {
      const next = new Set(current)
      next.delete(platform)
      return next
    })
    onChange(platform, '')
  }

  return (
    <div className="flex flex-col gap-5">
      {visible.map((platform) => {
        const id = `settings-${platform}`
        const errorId = `${id}-error`
        const error = errors[platform]
        const label = socialPlatformLabel(platform)
        const removable = !CORE_PLATFORMS.has(platform)
        return (
          <div key={platform}>
            <label htmlFor={id} className={labelClassName}>
              {label}
            </label>
            {/* Platform glyph as a prefix; added platforms get a remove
                button at the trailing edge, so every field is full width. */}
            <div className="relative">
              <SocialIcon
                platform={platform}
                size={14}
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-muted"
              />
              <Input
                id={id}
                ref={(node) => {
                  if (node) inputRefs.current.set(platform, node)
                  else inputRefs.current.delete(platform)
                }}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? errorId : undefined}
                maxLength={CONTENT_LIMITS.socialLink}
                value={values[platform] ?? ''}
                onChange={(event) => onChange(platform, event.target.value)}
                className={cn('pl-9', removable && 'pr-10', fieldClassName)}
                placeholder={socialPlatformPlaceholder(platform)}
              />
              {removable && (
                <button
                  type="button"
                  onClick={() => removePlatform(platform)}
                  aria-label={`remove ${label} link`}
                  className="absolute top-1/2 right-1 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-control text-text-muted transition-colors hover:bg-state-hover hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>
            {error && (
              <p
                id={errorId}
                role="alert"
                className="mt-2 mb-0 text-label text-danger"
              >
                {error}
              </p>
            )}
          </div>
        )
      })}

      {addable.length > 0 && (
        <div role="group" aria-label="Add a link">
          <div className={labelClassName}>add a link</div>
          <div className="flex flex-wrap gap-1.5">
            {addable.map((platform) => (
              <button
                key={platform}
                type="button"
                onClick={() => addPlatform(platform)}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-pill border border-line bg-canvas px-2.5 font-mono text-meta text-text-muted transition-colors hover:border-line-strong hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand pointer-coarse:min-h-11"
              >
                <Plus size={11} aria-hidden="true" />
                <SocialIcon platform={platform} size={12} />
                {socialPlatformLabel(platform)}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
