import { SocialIcon } from './social-icon'
import {
  resolveSocialLinks,
  socialLinkHref,
  socialPlatformLabel,
  type SocialLinkValues,
} from '@/lib/social-links'
import { cn } from '@/lib/utils'

export type { SocialLinkValues }

/**
 * GitHub plus every member-added platform as icons (the handle in a tooltip),
 * and the website as a label.
 */
export function SocialLinks({
  githubUsername,
  links,
  className,
}: {
  githubUsername: string
  links: SocialLinkValues
  className?: string
}) {
  const githubHref = socialLinkHref('github', githubUsername)
  const items = [
    ...(githubHref
      ? [
          {
            key: 'github',
            href: githubHref,
            label: 'github profile' as string | undefined,
            title: `github: ${githubUsername}`,
            content: <SocialIcon platform="github" size={16} />,
            // Derived from the verified GitHub account, not typed by the member.
            userSupplied: false,
          },
        ]
      : []),
    // The website renders as a text label, so it trails the icons.
    ...resolveSocialLinks(links)
      .sort(
        (a, b) =>
          Number(a.platform === 'website') - Number(b.platform === 'website'),
      )
      .map((link) =>
        link.platform === 'website'
          ? {
              key: link.platform,
              href: link.href,
              label: undefined,
              title: link.label,
              content: 'website',
              userSupplied: true,
            }
          : {
              key: link.platform,
              href: link.href,
              label: `${socialPlatformLabel(link.platform)} profile`,
              title: `${socialPlatformLabel(link.platform)}: ${link.label}`,
              content: <SocialIcon platform={link.platform} size={16} />,
              userSupplied: true,
            },
      ),
  ]

  if (items.length === 0) return null

  return (
    <span
      className={cn(
        'inline-flex flex-wrap items-center text-text-muted',
        className,
      )}
    >
      {items.map((item) => (
        <a
          key={item.key}
          href={item.href}
          target="_blank"
          // Member-entered links carry no endorsement (nofollow ugc).
          rel={
            item.userSupplied
              ? 'noopener noreferrer nofollow ugc'
              : 'noopener noreferrer'
          }
          aria-label={item.label}
          title={item.title}
          className={cn(
            'inline-flex items-center justify-center rounded-control font-mono text-label no-underline transition-colors hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
            // Icons are 32px squares (44px on touch); the text label sizes to
            // its word.
            item.label === undefined
              ? 'h-8 w-auto px-1.5 pointer-coarse:h-11'
              : 'size-8 pointer-coarse:size-11',
          )}
        >
          {item.content}
        </a>
      ))}
    </span>
  )
}
