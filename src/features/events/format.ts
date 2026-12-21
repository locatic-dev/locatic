export type EventPhase = 'upcoming' | 'live' | 'submissions' | 'ended'
export type EventKind =
  | 'hackathon'
  | 'build_weekend'
  | 'ship_week'
  | 'demo_day'
  | 'other'
export type EventMode = 'online' | 'in_person' | 'hybrid'

export const EVENT_KIND_LABELS: Record<EventKind, string> = {
  hackathon: 'hackathon',
  build_weekend: 'build weekend',
  ship_week: 'ship week',
  demo_day: 'demo day',
  other: 'build event',
}

export const EVENT_MODE_LABELS: Record<EventMode, string> = {
  online: 'online',
  in_person: 'in person',
  hybrid: 'hybrid',
}

export const EVENT_PHASE_LABELS: Record<EventPhase, string> = {
  upcoming: 'upcoming',
  live: 'happening now',
  submissions: 'submissions open',
  ended: 'ended',
}

const dayFormat: Intl.DateTimeFormatOptions = {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
}

/**
 * "Sep 26 – Sep 28, 2026", in UTC so server and browser agree. A range
 * across new year names both years: "Dec 30, 2026 – Jan 2, 2027".
 */
export function formatEventDates(startsAt: number, endsAt: number) {
  const start = new Date(startsAt)
  const end = new Date(endsAt)
  const year = end.getUTCFullYear()
  const startYear = start.getUTCFullYear()
  const sameDay =
    start.toISOString().slice(0, 10) === end.toISOString().slice(0, 10)
  const startLabel = start.toLocaleDateString('en-US', dayFormat)
  const endLabel = end.toLocaleDateString('en-US', dayFormat)
  if (sameDay) return `${startLabel}, ${year}`
  return startYear === year
    ? `${startLabel} – ${endLabel}, ${year}`
    : `${startLabel}, ${startYear} – ${endLabel}, ${year}`
}

/** "Sep 26, 2026, 14:30 UTC": exact times for deadlines and submissions. */
export function formatEventTime(timestamp: number) {
  return `${new Date(timestamp).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'UTC',
  })} UTC`
}

export function describeEventCounts(event: {
  submissionCount: number
  participantCount: number
}) {
  const submissions =
    event.submissionCount === 1
      ? '1 project'
      : `${event.submissionCount} projects`
  const people =
    event.participantCount === 1
      ? '1 builder'
      : `${event.participantCount} builders`
  return `${submissions} · ${people}`
}

/** A `<input type="datetime-local">` value (local time) for a timestamp. */
export function toDateTimeLocalValue(timestamp: number) {
  const date = new Date(timestamp)
  const offset = date.getTimezoneOffset() * 60_000
  return new Date(timestamp - offset).toISOString().slice(0, 16)
}

/** Parses a `datetime-local` value as local time; NaN when empty/invalid. */
export function fromDateTimeLocalValue(value: string) {
  return value ? new Date(value).getTime() : Number.NaN
}

export const LINK_KIND_LABELS = {
  luma: 'Luma',
  devpost: 'Devpost',
  website: 'website',
  other: 'link',
} as const
