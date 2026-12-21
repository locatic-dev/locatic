import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import type { Id } from '../../../convex/_generated/dataModel'
import { CalendarDays } from '@/lib/icons'
import { projectEventsQueryOptions } from './queries'

/**
 * The events a project was submitted to, on its page: each links to the
 * event and its gallery. Renders nothing for projects never submitted.
 */
export function ProjectEvents({ projectId }: { projectId: Id<'projects'> }) {
  const { data: events = [] } = useQuery(projectEventsQueryOptions(projectId))
  if (events.length === 0) return null
  return (
    <ul
      aria-label="events this project was submitted to"
      className="m-0 flex list-none flex-wrap items-center gap-x-3 gap-y-1 p-0 font-mono text-label text-text-muted"
    >
      {events.map((event) => (
        <li key={event.slug}>
          <Link
            to="/e/$slug"
            params={{ slug: event.slug }}
            className="inline-flex min-h-6 items-center gap-1.5 rounded-control hover:text-text"
          >
            <CalendarDays size={12} strokeWidth={1.4} aria-hidden="true" />
            <span>
              submitted to <span className="text-text">{event.name}</span>
            </span>
            {event.isLate && (
              <span className="rounded-pill border border-warning/50 px-1.5 text-warning">
                late
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  )
}
