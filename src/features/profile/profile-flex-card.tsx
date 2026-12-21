import { LangDot, langColor } from '@/components/ui/lang-dot'
import { Logo } from '@/components/ui/logo'
import { LxAvatar } from '@/components/ui/lx-avatar'
import { SocialIcon } from '@/components/ui/social-icon'
import { StatusPill } from '@/components/ui/status-pill'
import { compactNumber } from '@/lib/format'
import { MapPin, Star } from '@/lib/icons'
import type { ProfileCardData, ProfileCardOptions } from '@/lib/profile-card'
import { cn } from '@/lib/utils'

const HEATMAP_OPACITY_CLASSES = [
  'bg-surface-alt',
  'bg-brand/25',
  'bg-brand/50',
  'bg-brand/75',
  'bg-brand',
] as const

interface ProfileFlexCardProps {
  avatarUrl: string | null
  data: ProfileCardData
  options: ProfileCardOptions
  className?: string
}

/**
 * Interactive preview of a builder card. Scoped with
 * `data-theme` so switching accents updates the preview without mutating the
 * page theme.
 */
export function ProfileFlexCard({
  avatarUrl,
  data,
  options,
  className,
}: ProfileFlexCardProps) {
  const isSquare = options.format === 'square'
  const showCity = options.showCity && Boolean(data.locationLabel)
  const showRepos = options.showRepos && data.pinnedProjects.length > 0
  const showHeatmap = options.showHeatmap && data.contributions !== null
  const showLinks = options.showLinks && data.links.length > 0
  const hasLanguages = data.languages.length > 0

  return (
    <article
      data-theme={options.theme}
      className={cn(
        'mx-auto w-full overflow-hidden rounded-card border border-line bg-surface text-text shadow-card',
        isSquare && 'max-w-md',
        className,
      )}
    >
      <div className="flex flex-col gap-4 p-5">
        {/* Top strip */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2">
            <Logo size={16} />
            <span className="text-eyebrow text-text-muted">builder card</span>
          </div>

          {showCity && data.locationLabel && (
            <span className="inline-flex min-h-6 items-center gap-1.5 rounded-pill border border-line bg-surface-alt px-2.5 py-0.5 text-eyebrow text-place">
              <MapPin size={10} className="shrink-0 text-place" aria-hidden />
              <span>{data.locationLabel}</span>
            </span>
          )}
        </div>

        {/* Identity */}
        <div className="flex items-center gap-3">
          <LxAvatar
            name={data.displayName}
            avatarUrl={avatarUrl}
            size={44}
            className={cn(
              'shrink-0',
              data.isLive &&
                'ring-2 ring-live ring-offset-2 ring-offset-surface',
            )}
          />
          <div className="min-w-0 flex-1">
            <h3 className="m-0 truncate text-headline text-text">
              {data.displayName}
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span className="text-meta text-text-muted">
                @{data.githubUsername}
              </span>
              {data.buildStatus && (
                <StatusPill status={data.buildStatus} size="sm" />
              )}
            </div>
          </div>
        </div>

        {data.bio && (
          <p className="m-0 line-clamp-2 max-w-prose text-body text-text-muted">
            {data.bio}
          </p>
        )}

        {showLinks && (
          <ul
            aria-label="Links"
            className="m-0 flex list-none flex-wrap items-center gap-x-4 gap-y-1.5 p-0"
          >
            {data.links.map((link) => (
              <li
                key={link.platform}
                className="inline-flex min-w-0 items-center gap-1.5 text-meta text-text-muted"
              >
                <SocialIcon
                  platform={link.platform}
                  size={13}
                  className="shrink-0 text-text"
                />
                <span className="truncate">{link.label}</span>
              </li>
            ))}
          </ul>
        )}

        {/* Pinned / top shipped repos */}
        {showRepos && (
          <div
            className={cn(
              'grid gap-2',
              isSquare
                ? 'grid-cols-1'
                : data.pinnedProjects.length === 1
                  ? 'grid-cols-1'
                  : data.pinnedProjects.length === 2
                    ? 'grid-cols-1 sm:grid-cols-2'
                    : 'grid-cols-1 sm:grid-cols-3',
            )}
          >
            {data.pinnedProjects.map((repo) => (
              <div
                key={repo.name}
                className="flex min-w-0 flex-col gap-1.5 rounded-control border border-line bg-canvas p-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-sans text-label font-semibold text-text">
                    {repo.name}
                  </span>
                  {repo.demoHost && (
                    <span className="shrink-0 text-meta text-brand">
                      ↗ {repo.demoHost}
                    </span>
                  )}
                </div>
                {repo.description && (
                  <p className="m-0 line-clamp-2 font-sans text-meta text-text-muted">
                    {repo.description}
                  </p>
                )}
                <div className="mt-auto flex items-center justify-between gap-2 pt-1 text-meta text-text-muted">
                  {repo.language ? (
                    <LangDot lang={repo.language} size={7} showLabel />
                  ) : (
                    <span />
                  )}
                  {repo.stars > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <Star size={11} aria-hidden="true" />
                      {compactNumber(repo.stars)}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Contribution heatmap + primary stack */}
        {(showHeatmap || hasLanguages) && (
          <div
            className={cn(
              'grid items-end gap-3',
              !isSquare && showHeatmap && hasLanguages
                ? 'grid-cols-1 sm:grid-cols-[1.35fr_1fr]'
                : 'grid-cols-1',
            )}
          >
            {showHeatmap && data.contributions && (
              <div className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-2 text-meta text-text-muted">
                  <span className="text-eyebrow">contributions (6m)</span>
                  <span className="text-text">
                    {compactNumber(data.contributions.total)} commits
                  </span>
                </div>
                <div
                  className="grid grid-cols-[repeat(26,minmax(0,1fr))] gap-0.5"
                  aria-hidden="true"
                >
                  {data.contributions.levels.map((level, index) => (
                    <span
                      key={index}
                      className={cn(
                        'aspect-square rounded-control',
                        HEATMAP_OPACITY_CLASSES[level] ??
                          HEATMAP_OPACITY_CLASSES[0],
                      )}
                    />
                  ))}
                </div>
              </div>
            )}

            {hasLanguages && (
              <div className="flex flex-col gap-1.5">
                <span className="text-eyebrow text-text-muted">
                  primary stack
                </span>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-meta text-text-muted">
                  {data.languages.map((language) => (
                    <span
                      key={language.name}
                      className="inline-flex items-center gap-1.5"
                    >
                      <span
                        aria-hidden="true"
                        className="size-2 shrink-0 rounded-pill"
                        style={{ background: langColor(language.name) }}
                      />
                      <span>
                        {language.name} {language.pct}%
                      </span>
                    </span>
                  ))}
                </div>
                <span
                  aria-hidden="true"
                  className="flex h-1 w-full gap-0.5 overflow-hidden rounded-pill bg-surface-alt"
                >
                  {data.languages.map((language) => (
                    <span
                      key={language.name}
                      className="rounded-pill"
                      style={{
                        flexGrow: language.pct,
                        flexBasis: 0,
                        minWidth: 6,
                        background: langColor(language.name),
                      }}
                    />
                  ))}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer hairline */}
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface-chrome px-5 py-2.5 text-meta text-text-muted">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-text">
            {compactNumber(data.projectsCount)}{' '}
            {data.projectsCount === 1 ? 'shipped repo' : 'shipped repos'}
          </span>
          {data.totalStars > 0 && (
            <span className="inline-flex items-center gap-1">
              <Star size={11} aria-hidden="true" />
              <span className="text-text">
                {compactNumber(data.totalStars)}
              </span>
            </span>
          )}
          {data.isLive && (
            <span className="inline-flex items-center gap-1.5 text-live">
              <span
                aria-hidden="true"
                className="size-1.5 rounded-pill bg-live"
              />
              active 24h
            </span>
          )}
        </div>
        <span className="text-brand">locatic.dev/u/{data.githubUsername}</span>
      </footer>
    </article>
  )
}
