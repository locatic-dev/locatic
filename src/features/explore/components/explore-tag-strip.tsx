import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  tagSummaryQueryOptions,
  trendingTagsQueryOptions,
} from '@/features/tags/queries'
import { CalendarDays, Hash } from '@/lib/icons'

const chipClass =
  'inline-flex min-h-8 shrink-0 items-center gap-1 rounded-pill border border-line px-2.5 font-mono text-meta text-text-muted transition-colors hover:border-line-strong hover:text-text pointer-coarse:min-h-11'

/** Header for a `#tag` search: results are global, the tag page has more. */
function TagSearchHeader({ tag }: { tag: string }) {
  const { data: summary } = useQuery(tagSummaryQueryOptions(tag))
  const count = summary?.projectCount ?? 0
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-card border border-line bg-surface px-4 py-3">
      <div className="flex min-w-0 flex-col">
        <span className="text-title text-text wrap-anywhere">#{tag}</span>
        <span className="font-mono text-meta text-text-muted">
          {summary
            ? `${count === 1 ? '1 project' : `${count} projects`} everywhere${summary.events.length > 0 ? ` · ${summary.events.length === 1 ? '1 event' : `${summary.events.length} events`}` : ''}`
            : 'tag searches cover every city'}
        </span>
      </div>
      <Link to="/t/$tag" params={{ tag }} className={chipClass}>
        open tag page →
      </Link>
    </div>
  )
}

/** Trending tags and a way into events, above the project feed. */
function TrendingTags() {
  const { data: trending = [] } = useQuery(trendingTagsQueryOptions(8))
  return (
    <nav
      aria-label="trending tags"
      className="mb-4 flex min-w-0 gap-2 overflow-x-auto pb-1 [scrollbar-width:none]"
    >
      <Link to="/events" className={chipClass}>
        <CalendarDays size={12} aria-hidden="true" />
        events
      </Link>
      {trending.map((item) => (
        <Link
          key={item.topic}
          to="/t/$tag"
          params={{ tag: item.topic }}
          className={chipClass}
        >
          <Hash size={11} aria-hidden="true" />
          {item.topic}
        </Link>
      ))}
    </nav>
  )
}

export function ExploreTagStrip({ tagQuery }: { tagQuery: string | null }) {
  return tagQuery ? <TagSearchHeader tag={tagQuery} /> : <TrendingTags />
}
