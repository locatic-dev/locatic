import { ConvexError } from 'convex/values'

import type { Doc } from '../_generated/dataModel'
import type { DatabaseReader, MutationCtx } from '../_generated/server'
import { parseTagQuery } from './project_topics'

const DAY_MS = 24 * 60 * 60 * 1000

export const EVENT_LIMITS = {
  nameMax: 80,
  descriptionMax: 2_000,
  linksMax: 5,
  linkTitleMax: 80,
  organizersMax: 5,
  submissionsPerBuilder: 3,
  maxDurationMs: 60 * DAY_MS,
  maxSubmissionWindowMs: 30 * DAY_MS,
  maxStartAheadMs: 365 * DAY_MS,
  maxStartBehindMs: 30 * DAY_MS,
} as const

/**
 * Listing rules. Events start unlisted and work by link; they join `/events`
 * and Explore once real builders use them: enough distinct builders
 * submitted, or enough participants who have public work on Locatic.
 * Listing is sticky; only deletion takes an event out.
 */
export const LISTING_MIN_SUBMITTERS = 3
export const LISTING_MIN_ACTIVE_PARTICIPANTS = 5
/**
 * Events nobody submitted to leave listings this long after their deadline,
 * and `events.purgeInactive` then deletes them for good.
 */
export const EMPTY_EVENT_GRACE_MS = 14 * DAY_MS
/** Explore shows upcoming events only this close to their start. */
export const UPCOMING_WINDOW_MS = 14 * DAY_MS
/** "Recently ended" in Explore. */
export const RECENTLY_ENDED_MS = 14 * DAY_MS

export type EventPhase = 'upcoming' | 'live' | 'submissions' | 'ended'

type EventTimes = Pick<
  Doc<'events'>,
  'startsAt' | 'endsAt' | 'submissionDeadline'
>

export function getEventPhase(event: EventTimes, now: number): EventPhase {
  if (now < event.startsAt) return 'upcoming'
  if (now < event.endsAt) return 'live'
  if (now < event.submissionDeadline) return 'submissions'
  return 'ended'
}

export function getSubmissionTiming(
  event: EventTimes & Pick<Doc<'events'>, 'lateSubmissions'>,
  now: number,
): { allowed: true; isLate: boolean } | { allowed: false; reason: string } {
  if (now < event.startsAt) {
    return {
      allowed: false,
      reason: 'Submissions open when the event starts',
    }
  }
  if (now <= event.submissionDeadline) return { allowed: true, isLate: false }
  if (event.lateSubmissions === 'allow') return { allowed: true, isLate: true }
  return { allowed: false, reason: 'Submissions for this event are closed' }
}

export function meetsListingThreshold(
  event: Pick<Doc<'events'>, 'submitterCount' | 'activeParticipantCount'>,
) {
  return (
    event.submitterCount >= LISTING_MIN_SUBMITTERS ||
    event.activeParticipantCount >= LISTING_MIN_ACTIVE_PARTICIPANTS
  )
}

/** The listing fields after a count change: listing only ever turns on. */
export function nextListingState(event: Doc<'events'>, now: number) {
  if (event.isListed || event.deletedAt !== null) {
    return null
  }
  return meetsListingThreshold(event)
    ? { isListed: true, listedAt: event.listedAt ?? now }
    : null
}

/** Whether a listed event still belongs in public lists at `now`. */
export function isFreshForListings(event: Doc<'events'>, now: number) {
  if (!event.isListed || event.deletedAt !== null) {
    return false
  }
  return !(
    event.submissionCount === 0 &&
    now > event.submissionDeadline + EMPTY_EVENT_GRACE_MS
  )
}

export function isEventPubliclyReadable(event: Doc<'events'> | null) {
  return Boolean(event && event.deletedAt === null)
}

/** Listed events using a tag, newest first; unlisted ones work by link only. */
export async function listEventsForTag(
  db: DatabaseReader,
  tag: string,
  now: number,
) {
  const events = await db
    .query('events')
    .withIndex('by_tag', (query) => query.eq('tag', tag))
    .take(50)
  return events
    .filter((event) => isFreshForListings(event, now))
    .sort((left, right) => right.startsAt - left.startsAt)
    .slice(0, 5)
}

const LUMA_HOSTS = new Set(['lu.ma', 'luma.com', 'www.luma.com'])

function hostMatches(host: string, domain: string) {
  return host === domain || host.endsWith(`.${domain}`)
}

/** An https link with its kind, or a ConvexError naming what is wrong. */
export function normalizeEventLink(rawUrl: string, rawTitle: string | null) {
  const trimmed = rawUrl.trim()
  let url: URL
  try {
    url = new URL(
      /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`,
    )
  } catch {
    throw new ConvexError(`"${trimmed}" is not a valid link`)
  }
  if (url.protocol !== 'https:') {
    throw new ConvexError('Event links must use https')
  }
  if (url.username || url.password) {
    throw new ConvexError('Event links cannot contain credentials')
  }
  const host = url.hostname.toLowerCase()
  if (!host.includes('.')) {
    throw new ConvexError(`"${trimmed}" is not a valid link`)
  }
  const kind = LUMA_HOSTS.has(host)
    ? ('luma' as const)
    : hostMatches(host, 'devpost.com')
      ? ('devpost' as const)
      : ('website' as const)
  const title = rawTitle?.trim().slice(0, EVENT_LIMITS.linkTitleMax) || null
  const href = url.toString()
  if (href.length > 500) {
    throw new ConvexError('Event links must be 500 characters or less')
  }
  return { kind, url: href, title }
}

export function slugifyEventName(name: string) {
  return (
    name
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48)
      .replace(/-+$/g, '') || 'event'
  )
}

export type EventInput = {
  name: string
  description: string
  tag: string
  startsAt: number
  endsAt: number
  submissionDeadline: number
  links: Array<{ url: string; title: string | null }>
}

/** Validates and normalizes an event form; throws a ConvexError per issue. */
export function normalizeEventInput(
  input: EventInput,
  now: number,
  {
    previousStartsAt,
  }: {
    /** On update: the stored start, which may stay where it is. */
    previousStartsAt?: number
  } = {},
) {
  const name = input.name.trim().replace(/\s+/g, ' ')
  if (name.length < 3) {
    throw new ConvexError('Event name must be at least 3 characters')
  }
  if (name.length > EVENT_LIMITS.nameMax) {
    throw new ConvexError(
      `Event name must be ${EVENT_LIMITS.nameMax} characters or less`,
    )
  }
  const description = input.description.trim()
  if (description.length > EVENT_LIMITS.descriptionMax) {
    throw new ConvexError(
      `Description must be ${EVENT_LIMITS.descriptionMax} characters or less`,
    )
  }
  const tag = parseTagQuery(input.tag)
  if (!tag || tag.length < 3) {
    throw new ConvexError('Pick a tag of at least 3 letters, numbers or dashes')
  }
  const { startsAt, endsAt, submissionDeadline } = input
  if (![startsAt, endsAt, submissionDeadline].every(Number.isFinite)) {
    throw new ConvexError('Event dates are invalid')
  }
  if (endsAt <= startsAt) {
    throw new ConvexError('The event must end after it starts')
  }
  if (endsAt - startsAt > EVENT_LIMITS.maxDurationMs) {
    throw new ConvexError('Events can run for at most 60 days')
  }
  if (submissionDeadline < endsAt) {
    throw new ConvexError(
      'The submission deadline cannot be before the event ends',
    )
  }
  if (submissionDeadline - endsAt > EVENT_LIMITS.maxSubmissionWindowMs) {
    throw new ConvexError(
      'Submissions can stay open at most 30 days after the event',
    )
  }
  // A new or moved start must sit within the creation window; an update
  // that keeps the start may save an event that has long since begun.
  const startMoved = startsAt !== previousStartsAt
  if (startMoved && startsAt - now > EVENT_LIMITS.maxStartAheadMs) {
    throw new ConvexError('Events can start at most a year ahead')
  }
  if (
    startMoved &&
    now - startsAt > EVENT_LIMITS.maxStartBehindMs &&
    endsAt < now
  ) {
    throw new ConvexError('This event ended too long ago')
  }
  if (input.links.length > EVENT_LIMITS.linksMax) {
    throw new ConvexError(
      `Events can have at most ${EVENT_LIMITS.linksMax} links`,
    )
  }
  const links = input.links
    .filter((link) => link.url.trim())
    .map((link) => normalizeEventLink(link.url, link.title))
  return {
    name,
    description,
    tag,
    startsAt,
    endsAt,
    submissionDeadline,
    links,
  }
}

export async function patchEventCounts(
  ctx: MutationCtx,
  event: Doc<'events'>,
  changes: Partial<
    Pick<
      Doc<'events'>,
      | 'submissionCount'
      | 'submitterCount'
      | 'participantCount'
      | 'activeParticipantCount'
    >
  >,
  now: number,
) {
  const next = { ...event, ...changes }
  const listing = nextListingState(next, now)
  await ctx.db.patch(event._id, {
    ...changes,
    ...listing,
    updatedAt: now,
  })
}

export async function deleteSubmission(
  ctx: MutationCtx,
  submission: Doc<'event_submissions'>,
  now: number,
) {
  await ctx.db.delete(submission._id)
  const event = await ctx.db.get(submission.eventId)
  if (!event) return
  const remaining = await ctx.db
    .query('event_submissions')
    .withIndex('by_event_submitter', (query) =>
      query.eq('eventId', event._id).eq('submittedBy', submission.submittedBy),
    )
    .first()
  await patchEventCounts(
    ctx,
    event,
    {
      submissionCount: Math.max(0, event.submissionCount - 1),
      submitterCount: Math.max(0, event.submitterCount - (remaining ? 0 : 1)),
    },
    now,
  )
  // It may have been the submission that kept the event; recheck it.
  await clearEventRetention(ctx, event)
}

/** Makes `events.purgeInactive` check the event again on its next run. */
export async function clearEventRetention(
  ctx: MutationCtx,
  event: Doc<'events'>,
) {
  if (event.retainedAt !== undefined) {
    await ctx.db.patch(event._id, { retainedAt: undefined })
  }
}
