import { Link } from '@tanstack/react-router'
import { usePaginatedQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { Button } from '@/components/ui/button'
import { cardSheetClass } from '@/components/ui/card-sheet'
import { EmptyState } from '@/components/ui/empty-state'
import { ProjectCard } from '@/components/ui/project-card'
import { Skeleton } from '@/components/ui/skeleton'
import { toProjectCardData } from '@/features/project-card-preview'
import { formatEventDates } from '@/features/events/format'
import { CalendarDays, Hash } from '@/lib/icons'
import { relativeTime } from '@/lib/time'
import { TAG_PAGE_SIZE } from './queries'

export type TagSummary = {
  tag: string
  projectCount: number
  lastUsedAt: number | null
  isTrending: boolean
  events: Array<{
    slug: string
    name: string
    startsAt: number
    endsAt: number
    submissionCount: number
  }>
}

function TagHeader({
  tag,
  summary,
}: {
  tag: string
  summary: TagSummary | null
}) {
  const count = summary?.projectCount ?? 0
  return (
    <header className="flex min-w-0 flex-col gap-1">
      <p className="m-0 text-meta lowercase text-text-muted">tag</p>
      <h1 className="m-0 text-headline text-text wrap-anywhere">#{tag}</h1>
      <p className="m-0 font-mono text-meta text-text-muted">
        {count === 1 ? '1 project' : `${count.toLocaleString()} projects`}
        {summary?.lastUsedAt
          ? ` · last tagged ${relativeTime(summary.lastUsedAt)}`
          : ''}
        {summary?.isTrending ? ' · trending this week' : ''}
      </p>
    </header>
  )
}

function TagEvents({ events }: { events: TagSummary['events'] }) {
  return (
    <section aria-labelledby="tag-events" className="flex flex-col gap-2">
      <h2 id="tag-events" className="sr-only">
        events using this tag
      </h2>
      {events.map((event) => (
        <Link
          key={event.slug}
          to="/e/$slug"
          params={{ slug: event.slug }}
          className="lx-card flex items-center gap-3 rounded-card border border-line bg-surface px-4 py-3"
        >
          <CalendarDays
            size={18}
            strokeWidth={1.4}
            aria-hidden="true"
            className="shrink-0 text-text-muted"
          />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-body text-text wrap-anywhere">
              {event.name}
            </span>
            <span className="font-mono text-meta text-text-muted">
              {formatEventDates(event.startsAt, event.endsAt)} ·{' '}
              {event.submissionCount === 1
                ? '1 submission'
                : `${event.submissionCount} submissions`}
            </span>
          </span>
          <span className="shrink-0 font-mono text-label text-text-muted">
            gallery →
          </span>
        </Link>
      ))}
    </section>
  )
}

function TagProjectsSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">loading projects</span>
      <div aria-hidden="true" className={cardSheetClass}>
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="flex flex-col gap-2 bg-surface px-5 py-4">
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-3 w-full" />
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * Every builder's projects with one tag, newest tag first. Builders without a
 * city appear here too: adding the tag is what they opted into.
 */
export function TagPageView({
  tag,
  summary,
}: {
  tag: string
  summary: TagSummary | null
}) {
  const projects = usePaginatedQuery(
    api.tags.listProjects,
    { tag },
    { initialNumItems: TAG_PAGE_SIZE },
  )

  return (
    <div className="lx-page-width-feed flex flex-col gap-6">
      <TagHeader tag={tag} summary={summary} />
      {summary && summary.events.length > 0 && (
        <TagEvents events={summary.events} />
      )}

      <section aria-labelledby="tag-projects" className="flex flex-col gap-3">
        <h2 id="tag-projects" className="m-0 text-title text-text">
          projects
        </h2>
        {projects.status === 'LoadingFirstPage' && <TagProjectsSkeleton />}
        {projects.status === 'Exhausted' && projects.results.length === 0 && (
          <EmptyState
            size="compact"
            headingLevel={3}
            icon={<Hash size={28} strokeWidth={1.2} />}
            title={`nothing tagged #${tag} yet`}
            description="add this tag to a project from its page (topics), or submit it to an event that uses it."
          />
        )}
        {projects.results.length > 0 && (
          <div className={cardSheetClass}>
            {projects.results.map((project) => (
              <ProjectCard
                key={String(project.projectId)}
                variant="row"
                project={toProjectCardData(project)}
                authorLink={{
                  username: project.authorHandle,
                  search: { tab: 'projects' },
                }}
                projectLink={{ owner: project.owner, repo: project.repo }}
                showActions={false}
              />
            ))}
          </div>
        )}
        {(projects.status === 'CanLoadMore' ||
          projects.status === 'LoadingMore') && (
          <div className="py-3 text-center">
            <Button
              size="meta"
              onClick={() => projects.loadMore(TAG_PAGE_SIZE)}
              disabled={projects.status === 'LoadingMore'}
            >
              {projects.status === 'LoadingMore' ? 'loading…' : 'load more'}
            </Button>
          </div>
        )}
      </section>
    </div>
  )
}
