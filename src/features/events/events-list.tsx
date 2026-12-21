import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { cardSheetClass } from '@/components/ui/card-sheet'
import { EventRow, type EventCard } from './event-row'
import { eventListQueryOptions, myEventsQueryOptions } from './queries'

function EventSection({
  id,
  title,
  events,
  empty,
}: {
  id: string
  title: string
  events: EventCard[] | undefined
  empty: string
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="m-0 text-title text-text">
        {title}
      </h2>
      {events === undefined ? (
        <p className="m-0 font-mono text-meta text-text-muted">loading…</p>
      ) : events.length === 0 ? (
        <p className="m-0 text-body text-text-muted">{empty}</p>
      ) : (
        <div className={cardSheetClass}>
          {events.map((event) => (
            <EventRow key={String(event._id)} event={event} />
          ))}
        </div>
      )}
    </section>
  )
}

/**
 * Build events (hackathons, build weekends, ship weeks, demo days). Only
 * events real builders use are listed; new ones work by link until then.
 */
export function EventsListView({
  isAuthenticated,
}: {
  isAuthenticated: boolean
}) {
  const now = useQuery(eventListQueryOptions('now'))
  const upcoming = useQuery(eventListQueryOptions('upcoming'))
  const past = useQuery(eventListQueryOptions('past'))
  const mine = useQuery({
    ...myEventsQueryOptions(),
    enabled: isAuthenticated,
  })

  return (
    <div className="lx-page-width-feed flex flex-col gap-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="m-0 text-headline text-text">events</h1>
          <p className="m-0 mt-1 max-w-(--lx-form-max) text-body text-text-muted">
            hackathons, build weekends and demo days, with the projects builders
            made there. rsvps and tickets stay on luma or devpost.
          </p>
        </div>
        <Button asChild variant="primary" size="touch">
          <Link to="/events/new">new event</Link>
        </Button>
      </header>

      {isAuthenticated && mine.data && mine.data.length > 0 && (
        <EventSection
          id="events-mine"
          title="yours"
          events={mine.data}
          empty=""
        />
      )}
      <EventSection
        id="events-now"
        title="happening now"
        events={now.data}
        empty="nothing running right now."
      />
      <EventSection
        id="events-upcoming"
        title="upcoming"
        events={upcoming.data}
        empty="no upcoming events listed yet."
      />
      <EventSection
        id="events-past"
        title="recent galleries"
        events={past.data}
        empty="no finished events yet."
      />
    </div>
  )
}
