import { SOCIAL_ICON_GLYPHS } from '@/lib/social-link-icons'
import type { SocialLinkPlatform } from '@/lib/social-links'

export function SocialIcon({
  platform,
  size = 16,
  className,
}: {
  platform: SocialLinkPlatform | 'github'
  size?: number
  className?: string
}) {
  const glyph = SOCIAL_ICON_GLYPHS[platform]
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={className}
      aria-hidden
      focusable="false"
    >
      {glyph.mode === 'fill' ? (
        <path fill="currentColor" d={glyph.path} />
      ) : (
        <path
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          d={glyph.path}
        />
      )}
    </svg>
  )
}
