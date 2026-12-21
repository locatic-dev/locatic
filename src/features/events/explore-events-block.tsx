import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { EventRow } from './event-row'
import { eventRailQueryOptions } from './queries'

/**
 * Explore's events block: what is on now, starting within two weeks, and
 * galleries that just closed. Renders nothing when there is nothing listed,
 * so a quiet week leaves Explore as it was.
 */
export function ExploreEventsBlock() {
  const { data } = useQuery(eventRailQueryOptions())
  if (!data) return null
  const groups = [
    ['happening now', data.now],
    ['coming up', data.upcoming],
    ['recent galleries', data.recent],
  ] as const
  if (groups.every(([, events]) => events.length === 0)) return null

  return (
    <section
      aria-labelledby="explore-events"
      className="mt-5 flex min-w-0 flex-col gap-3 border-t border-line pt-5"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="explore-events" className="m-0 text-eyebrow text-text-muted">
          events
        </h2>
        <Link
          to="/events"
          className="font-mono text-meta text-text-muted hover:text-text"
        >
          all →
        </Link>
      </div>
      {groups.map(([label, events]) =>
        events.length > 0 ? (
          <div key={label} className="flex flex-col gap-1">
            <h3 className="m-0 font-mono text-meta text-text-muted">{label}</h3>
            <ul className="-mx-2 m-0 flex list-none flex-col p-0">
              {events.map((event) => (
                <li key={String(event._id)}>
                  <EventRow event={event} compact />
                </li>
              ))}
            </ul>
          </div>
        ) : null,
      )}
    </section>
  )
}
