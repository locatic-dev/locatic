import { Link } from '@tanstack/react-router'
import type { FunctionReturnType } from 'convex/server'
import type { api } from '../../../convex/_generated/api'
import {
  EVENT_KIND_LABELS,
  EVENT_PHASE_LABELS,
  describeEventCounts,
  formatEventDates,
} from './format'

export type EventCard = FunctionReturnType<typeof api.events.list>[number]

/** One event in a list: name, dates, phase, tag and counts. */
export function EventRow({
  event,
  compact = false,
}: {
  event: EventCard
  compact?: boolean
}) {
  const active = event.phase === 'live' || event.phase === 'submissions'
  return (
    <Link
      to="/e/$slug"
      params={{ slug: event.slug }}
      preload="intent"
      className={
        compact
          ? 'flex min-h-11 flex-col gap-0.5 rounded-control px-2 py-1.5 hover:bg-state-hover'
          : 'lx-card flex flex-col gap-1 bg-surface px-5 py-4'
      }
    >
      <span className="flex min-w-0 items-center gap-2">
        {active && (
          <span
            aria-hidden="true"
            className="size-1.5 shrink-0 rounded-full bg-brand"
          />
        )}
        <span
          className={
            compact
              ? 'truncate text-label text-text'
              : 'text-title text-text wrap-anywhere'
          }
        >
          {event.name}
        </span>
      </span>
      <span className="font-mono text-meta text-text-muted wrap-anywhere">
        {compact
          ? `${EVENT_PHASE_LABELS[event.phase]} · #${event.tag}`
          : `${EVENT_KIND_LABELS[event.kind]} · ${formatEventDates(event.startsAt, event.endsAt)} · #${event.tag}`}
      </span>
      {!compact && (
        <span className="font-mono text-meta text-text-muted">
          {EVENT_PHASE_LABELS[event.phase]}
          {event.cityName ? ` · ${event.cityName}` : ''} ·{' '}
          {describeEventCounts(event)}
          {event.isListed ? '' : ' · unlisted'}
        </span>
      )}
    </Link>
  )
}
