import { paginationOptsValidator } from 'convex/server'
import { ConvexError, v } from 'convex/values'

import { internal } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import {
  internalMutation,
  internalQuery,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from './_generated/server'
import { getViewerFromAuth, getViewerOrThrow } from './lib/auth'
import {
  EMPTY_EVENT_GRACE_MS,
  EVENT_LIMITS,
  RECENTLY_ENDED_MS,
  UPCOMING_WINDOW_MS,
  getEventPhase,
  getSubmissionTiming,
  isEventPubliclyReadable,
  isFreshForListings,
  clearEventRetention,
  deleteSubmission,
  normalizeEventInput,
  patchEventCounts,
  slugifyEventName,
} from './lib/events'
import { isProfileGone, isProfileOpenToSignedOutVisitors } from './lib/privacy'
import {
  buildProjectCardPreview,
  projectCardPreviewValidator,
} from './lib/project_previews'
import {
  indexedProjectTopics,
  MAX_TOPIC_COUNT,
  parseTagQuery,
  writeProjectTags,
} from './lib/project_topics'
import { enforceRateLimit } from './lib/rate_limits'
import {
  eventKindValidator,
  eventLateSubmissionsValidator,
  eventLinkValidator,
  eventModeValidator,
} from './lib/validators'

const eventInputFields = {
  name: v.string(),
  description: v.string(),
  tag: v.string(),
  kind: eventKindValidator,
  mode: eventModeValidator,
  cityId: v.union(v.id('cities'), v.null()),
  startsAt: v.number(),
  endsAt: v.number(),
  submissionDeadline: v.number(),
  lateSubmissions: eventLateSubmissionsValidator,
  links: v.array(
    v.object({ url: v.string(), title: v.union(v.string(), v.null()) }),
  ),
}

const eventPhaseValidator = v.union(
  v.literal('upcoming'),
  v.literal('live'),
  v.literal('submissions'),
  v.literal('ended'),
)

const personValidator = v.object({
  userId: v.id('users'),
  username: v.string(),
  displayName: v.string(),
  avatarUrl: v.string(),
})

const eventCardFields = {
  _id: v.id('events'),
  slug: v.string(),
  name: v.string(),
  tag: v.string(),
  kind: eventKindValidator,
  mode: eventModeValidator,
  cityName: v.union(v.string(), v.null()),
  startsAt: v.number(),
  endsAt: v.number(),
  submissionDeadline: v.number(),
  phase: eventPhaseValidator,
  submissionCount: v.number(),
  submitterCount: v.number(),
  participantCount: v.number(),
  isListed: v.boolean(),
}

const eventCardValidator = v.object(eventCardFields)

type Viewer = Doc<'users'>

async function getCityName(
  ctx: QueryCtx,
  cityId: Id<'cities'> | null,
): Promise<string | null> {
  if (!cityId) return null
  const city = await ctx.db.get(cityId)
  return city?.displayName ?? null
}

async function toEventCard(ctx: QueryCtx, event: Doc<'events'>, now: number) {
  return {
    _id: event._id,
    slug: event.slug,
    name: event.name,
    tag: event.tag,
    kind: event.kind,
    mode: event.mode,
    cityName: await getCityName(ctx, event.cityId),
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    submissionDeadline: event.submissionDeadline,
    phase: getEventPhase(event, now),
    submissionCount: event.submissionCount,
    submitterCount: event.submitterCount,
    participantCount: event.participantCount,
    isListed: event.isListed,
  }
}

/** A person shown on an event page, or null when they must stay hidden. */
function toPerson(user: Doc<'users'> | null, viewer: Viewer | null) {
  if (!user || isProfileGone(user)) return null
  if (!viewer && !isProfileOpenToSignedOutVisitors(user)) return null
  return {
    userId: user._id,
    username: user.github.username,
    displayName: user.profile.displayName,
    avatarUrl: user.profile.avatarUrl,
  }
}

async function getOrganizerRows(ctx: QueryCtx, eventId: Id<'events'>) {
  return await ctx.db
    .query('event_organizers')
    .withIndex('by_event', (query) => query.eq('eventId', eventId))
    .take(EVENT_LIMITS.organizersMax + 1)
}

async function isOrganizer(
  ctx: QueryCtx,
  eventId: Id<'events'>,
  userId: Id<'users'>,
) {
  return (
    (await ctx.db
      .query('event_organizers')
      .withIndex('by_event_user', (query) =>
        query.eq('eventId', eventId).eq('userId', userId),
      )
      .unique()) !== null
  )
}

async function requireLiveEvent(ctx: QueryCtx, eventId: Id<'events'>) {
  const event = await ctx.db.get(eventId)
  if (!event || event.deletedAt !== null) {
    throw new ConvexError('Event not found')
  }
  return event
}

async function requireOrganizer(
  ctx: QueryCtx,
  eventId: Id<'events'>,
  viewer: Viewer,
) {
  const event = await requireLiveEvent(ctx, eventId)
  if (!(await isOrganizer(ctx, eventId, viewer._id))) {
    throw new ConvexError('Only organizers can change this event')
  }
  return event
}

async function findUniqueSlug(ctx: QueryCtx, name: string) {
  const base = slugifyEventName(name)
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const slug =
      attempt === 0 ? base : `${base}-${Math.random().toString(36).slice(2, 6)}`
    const existing = await ctx.db
      .query('events')
      .withIndex('by_slug', (query) => query.eq('slug', slug))
      .first()
    if (!existing) return slug
  }
  throw new ConvexError(
    'Could not pick a link for this event; try another name',
  )
}

async function findActiveEventWithTag(
  ctx: QueryCtx,
  tag: string,
  exceptId?: Id<'events'>,
) {
  const events = await ctx.db
    .query('events')
    .withIndex('by_tag', (query) => query.eq('tag', tag))
    .take(200)
  return (
    events.find(
      (event) => event.deletedAt === null && event._id !== exceptId,
    ) ?? null
  )
}

async function addParticipant(
  ctx: MutationCtx,
  event: Doc<'events'>,
  viewer: Viewer,
  now: number,
) {
  const existing = await ctx.db
    .query('event_participants')
    .withIndex('by_event_user', (query) =>
      query.eq('eventId', event._id).eq('userId', viewer._id),
    )
    .unique()
  if (existing) return { event, added: false }
  const hasPublicWork = viewer.stats.projectsCount > 0
  await ctx.db.insert('event_participants', {
    eventId: event._id,
    userId: viewer._id,
    joinedAt: now,
    hasPublicWork,
  })
  const changes = {
    participantCount: event.participantCount + 1,
    activeParticipantCount:
      event.activeParticipantCount + (hasPublicWork ? 1 : 0),
  }
  await patchEventCounts(ctx, event, changes, now)
  return { event: { ...event, ...changes }, added: true }
}

// ---------------------------------------------------------------------------
// Reads

export const getBySlug = query({
  args: { slug: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      ...eventCardFields,
      description: v.string(),
      lateSubmissions: eventLateSubmissionsValidator,
      links: v.array(eventLinkValidator),
      cityId: v.union(v.id('cities'), v.null()),
      activeParticipantCount: v.number(),
      createdAt: v.number(),
      organizers: v.array(personValidator),
      viewer: v.union(
        v.null(),
        v.object({
          isOrganizer: v.boolean(),
          isParticipant: v.boolean(),
          submissionCount: v.number(),
        }),
      ),
      submission: v.union(
        v.object({ allowed: v.literal(true), isLate: v.boolean() }),
        v.object({ allowed: v.literal(false), reason: v.string() }),
      ),
    }),
  ),
  handler: async (ctx, args) => {
    const event = await ctx.db
      .query('events')
      .withIndex('by_slug', (query) => query.eq('slug', args.slug))
      .first()
    if (!event || event.deletedAt !== null) return null
    const viewer = await getViewerFromAuth(ctx)
    const viewerIsOrganizer = viewer
      ? await isOrganizer(ctx, event._id, viewer._id)
      : false

    const now = Date.now()
    const organizerRows = await getOrganizerRows(ctx, event._id)
    const organizers = (
      await Promise.all(organizerRows.map((row) => ctx.db.get(row.userId)))
    ).flatMap((user) => {
      const person = toPerson(user, viewer)
      return person ? [person] : []
    })

    let viewerState = null
    if (viewer) {
      const [participant, submissions] = await Promise.all([
        ctx.db
          .query('event_participants')
          .withIndex('by_event_user', (query) =>
            query.eq('eventId', event._id).eq('userId', viewer._id),
          )
          .unique(),
        ctx.db
          .query('event_submissions')
          .withIndex('by_event_submitter', (query) =>
            query.eq('eventId', event._id).eq('submittedBy', viewer._id),
          )
          .take(EVENT_LIMITS.submissionsPerBuilder + 1),
      ])
      viewerState = {
        isOrganizer: viewerIsOrganizer,
        isParticipant: participant !== null,
        submissionCount: submissions.length,
      }
    }

    return {
      ...(await toEventCard(ctx, event, now)),
      description: event.description,
      lateSubmissions: event.lateSubmissions,
      links: event.links,
      cityId: event.cityId,
      activeParticipantCount: event.activeParticipantCount,
      createdAt: event.createdAt,
      organizers,
      viewer: viewerState,
      submission: getSubmissionTiming(event, now),
    }
  },
})

/** The event gallery: submitted projects, newest submission first. */
export const listSubmissions = query({
  args: {
    eventId: v.id('events'),
    paginationOpts: paginationOptsValidator,
  },
  returns: v.object({
    page: v.array(
      v.object({
        submissionId: v.id('event_submissions'),
        submittedAt: v.number(),
        isLate: v.boolean(),
        commitSha: v.union(v.string(), v.null()),
        canWithdraw: v.boolean(),
        project: projectCardPreviewValidator,
      }),
    ),
    isDone: v.boolean(),
    continueCursor: v.string(),
    splitCursor: v.optional(v.union(v.string(), v.null())),
    pageStatus: v.optional(
      v.union(
        v.literal('SplitRecommended'),
        v.literal('SplitRequired'),
        v.null(),
      ),
    ),
  }),
  handler: async (ctx, args) => {
    const event = await ctx.db.get(args.eventId)
    const viewer = await getViewerFromAuth(ctx)
    const viewerIsOrganizer =
      event && viewer ? await isOrganizer(ctx, event._id, viewer._id) : false
    if (!event || event.deletedAt !== null) {
      return { page: [], isDone: true, continueCursor: '' }
    }
    const rows = await ctx.db
      .query('event_submissions')
      .withIndex('by_event_submitted', (query) =>
        query.eq('eventId', event._id),
      )
      .order('desc')
      .paginate({
        ...args.paginationOpts,
        numItems: Math.min(Math.max(args.paginationOpts.numItems, 1), 24),
      })

    const page = []
    for (const row of rows.page) {
      const project = await ctx.db.get(row.projectId)
      if (!project?.locatic.isVisible) continue
      const owner = await ctx.db.get(project.ownerId)
      if (!owner || isProfileGone(owner)) continue
      page.push({
        submissionId: row._id,
        submittedAt: row.submittedAt,
        isLate: row.isLate,
        commitSha: row.commitSha,
        canWithdraw:
          viewer !== null &&
          (row.submittedBy === viewer._id || viewerIsOrganizer),
        project: await buildProjectCardPreview(ctx.db, project, {
          audience: 'public',
          owner,
          signals: { viewerId: viewer?._id ?? null, now: row.submittedAt },
        }),
      })
    }
    return {
      page,
      isDone: rows.isDone,
      continueCursor: rows.continueCursor,
      splitCursor: rows.splitCursor,
      pageStatus: rows.pageStatus,
    }
  },
})

/** Most recent participants (visitors see only public profiles). */
export const listParticipants = query({
  args: { eventId: v.id('events'), limit: v.optional(v.number()) },
  returns: v.array(personValidator),
  handler: async (ctx, args) => {
    const event = await ctx.db.get(args.eventId)
    if (!isEventPubliclyReadable(event)) return []
    const viewer = await getViewerFromAuth(ctx)
    const limit = Math.min(Math.max(Math.floor(args.limit ?? 24), 1), 48)
    const rows = await ctx.db
      .query('event_participants')
      .withIndex('by_event_joined', (query) =>
        query.eq('eventId', args.eventId),
      )
      .order('desc')
      .take(limit * 2)
    const people = []
    for (const row of rows) {
      const person = toPerson(await ctx.db.get(row.userId), viewer)
      if (person) people.push(person)
      if (people.length === limit) break
    }
    return people
  },
})

async function collectListed(
  ctx: QueryCtx,
  now: number,
  filter: 'now' | 'upcoming' | 'past',
  limit: number,
  upcomingWithinMs: number | null,
) {
  if (filter === 'upcoming') {
    const rows = await ctx.db
      .query('events')
      .withIndex('by_listed_starts', (query) =>
        query
          .eq('isListed', true)
          .gt('startsAt', now)
          .lte(
            'startsAt',
            upcomingWithinMs === null
              ? Number.MAX_SAFE_INTEGER
              : now + upcomingWithinMs,
          ),
      )
      .take(limit * 3)
    return rows
      .filter((event) => isFreshForListings(event, now))
      .slice(0, limit)
  }
  if (filter === 'now') {
    // Live or taking submissions: started, and the deadline is ahead.
    const rows = await ctx.db
      .query('events')
      .withIndex('by_listed_ends', (query) =>
        query
          .eq('isListed', true)
          .gte('endsAt', now - EVENT_LIMITS.maxSubmissionWindowMs),
      )
      .take(200)
    return rows
      .filter(
        (event) =>
          isFreshForListings(event, now) &&
          event.startsAt <= now &&
          now < event.submissionDeadline,
      )
      .sort((left, right) => left.submissionDeadline - right.submissionDeadline)
      .slice(0, limit)
  }
  const rows = await ctx.db
    .query('events')
    .withIndex('by_listed_ends', (query) =>
      query.eq('isListed', true).lt('endsAt', now),
    )
    .order('desc')
    .take(limit * 4)
  return rows
    .filter(
      (event) =>
        isFreshForListings(event, now) && event.submissionDeadline <= now,
    )
    .slice(0, limit)
}

export const list = query({
  args: {
    filter: v.union(v.literal('now'), v.literal('upcoming'), v.literal('past')),
    limit: v.optional(v.number()),
  },
  returns: v.array(eventCardValidator),
  handler: async (ctx, args) => {
    const now = Date.now()
    const limit = Math.min(Math.max(Math.floor(args.limit ?? 20), 1), 50)
    const events = await collectListed(ctx, now, args.filter, limit, null)
    return await Promise.all(
      events.map((event) => toEventCard(ctx, event, now)),
    )
  },
})

/** The compact Explore block: what is on now, soon, and just ended. */
export const rail = query({
  args: {},
  returns: v.object({
    now: v.array(eventCardValidator),
    upcoming: v.array(eventCardValidator),
    recent: v.array(eventCardValidator),
  }),
  handler: async (ctx) => {
    const now = Date.now()
    const [live, upcoming, past] = await Promise.all([
      collectListed(ctx, now, 'now', 3, null),
      collectListed(ctx, now, 'upcoming', 2, UPCOMING_WINDOW_MS),
      collectListed(ctx, now, 'past', 2, null),
    ])
    const recent = past.filter(
      (event) => now - event.submissionDeadline <= RECENTLY_ENDED_MS,
    )
    const toCards = (events: Doc<'events'>[]) =>
      Promise.all(events.map((event) => toEventCard(ctx, event, now)))
    return {
      now: await toCards(live),
      upcoming: await toCards(upcoming),
      recent: await toCards(recent),
    }
  },
})

/** Events the viewer organizes, including unlisted ones. */
export const mine = query({
  args: {},
  returns: v.array(eventCardValidator),
  handler: async (ctx) => {
    const viewer = await getViewerFromAuth(ctx)
    if (!viewer) return []
    const rows = await ctx.db
      .query('event_organizers')
      .withIndex('by_user', (query) => query.eq('userId', viewer._id))
      .take(50)
    const now = Date.now()
    const events = (
      await Promise.all(rows.map((row) => ctx.db.get(row.eventId)))
    ).filter(
      (event): event is Doc<'events'> =>
        event !== null && event.deletedAt === null,
    )
    events.sort((left, right) => right.startsAt - left.startsAt)
    return await Promise.all(
      events.map((event) => toEventCard(ctx, event, now)),
    )
  },
})

/** For the create form: is the tag free, and how used is it already? */
export const tagAvailability = query({
  args: { tag: v.string(), exceptEventId: v.optional(v.id('events')) },
  returns: v.object({
    tag: v.union(v.string(), v.null()),
    projectCount: v.number(),
    takenBy: v.union(
      v.null(),
      v.object({ slug: v.string(), name: v.string() }),
    ),
  }),
  handler: async (ctx, args) => {
    const tag = parseTagQuery(args.tag)
    if (!tag) return { tag: null, projectCount: 0, takenBy: null }
    const [row, event] = await Promise.all([
      ctx.db
        .query('topics')
        .withIndex('by_topic', (query) => query.eq('topic', tag))
        .unique(),
      findActiveEventWithTag(ctx, tag, args.exceptEventId),
    ])
    return {
      tag,
      projectCount: row?.projectCount ?? 0,
      takenBy: event ? { slug: event.slug, name: event.name } : null,
    }
  },
})

/** The viewer's visible projects for the submit dialog. */
export const mySubmittableProjects = query({
  args: { eventId: v.id('events') },
  returns: v.array(
    v.object({
      projectId: v.id('projects'),
      fullName: v.string(),
      description: v.union(v.string(), v.null()),
      alreadySubmitted: v.boolean(),
    }),
  ),
  handler: async (ctx, args) => {
    const viewer = await getViewerFromAuth(ctx)
    if (!viewer) return []
    const [projects, submissions] = await Promise.all([
      ctx.db
        .query('projects')
        .withIndex('by_owner_visible', (query) =>
          query.eq('ownerId', viewer._id).eq('locatic.isVisible', true),
        )
        .take(100),
      ctx.db
        .query('event_submissions')
        .withIndex('by_event_submitter', (query) =>
          query.eq('eventId', args.eventId).eq('submittedBy', viewer._id),
        )
        .take(EVENT_LIMITS.submissionsPerBuilder + 1),
    ])
    const submitted = new Set(submissions.map((row) => String(row.projectId)))
    return projects
      .sort(
        (left, right) => right.github.lastCommitAt - left.github.lastCommitAt,
      )
      .map((project) => ({
        projectId: project._id,
        fullName: project.github.fullName,
        description: project.github.description,
        alreadySubmitted: submitted.has(String(project._id)),
      }))
  },
})

// ---------------------------------------------------------------------------
// Writes

/** A live builder by GitHub username (a leading @ is fine), or an error. */
async function requireBuilderByUsername(ctx: QueryCtx, raw: string) {
  const username = raw.trim().replace(/^@/, '')
  const user = username
    ? await ctx.db
        .query('users')
        .withIndex('by_github_username', (query) =>
          query.eq('github.username', username),
        )
        .first()
    : null
  if (!user || isProfileGone(user)) {
    throw new ConvexError(`No Locatic builder named @${username}`)
  }
  return user
}

/**
 * Co-organizers picked on the create form: live builders, each once, never
 * the creator, and within the organizer limit once the creator is counted.
 */
async function resolveCoOrganizers(
  ctx: QueryCtx,
  creatorId: Id<'users'>,
  usernames: string[],
) {
  const byId = new Map<string, Id<'users'>>()
  for (const username of usernames) {
    const user = await requireBuilderByUsername(ctx, username)
    if (user._id !== creatorId) byId.set(String(user._id), user._id)
  }
  if (byId.size > EVENT_LIMITS.organizersMax - 1) {
    throw new ConvexError(
      `Events can have at most ${EVENT_LIMITS.organizersMax} organizers`,
    )
  }
  return [...byId.values()]
}

export const create = mutation({
  args: {
    ...eventInputFields,
    coOrganizerUsernames: v.optional(v.array(v.string())),
  },
  returns: v.object({ slug: v.string() }),
  handler: async (ctx, { coOrganizerUsernames = [], ...args }) => {
    const viewer = await getViewerOrThrow(ctx)
    if (viewer.stats.projectsCount < 1) {
      throw new ConvexError(
        'Share at least one public project before creating an event',
      )
    }
    const now = Date.now()
    const input = normalizeEventInput(args, now)
    if (await findActiveEventWithTag(ctx, input.tag)) {
      throw new ConvexError(
        `Another event already uses #${input.tag}; pick a more specific tag`,
      )
    }
    if (args.cityId && !(await ctx.db.get(args.cityId))) {
      throw new ConvexError('City not found')
    }
    const coOrganizers = await resolveCoOrganizers(
      ctx,
      viewer._id,
      coOrganizerUsernames,
    )
    await enforceRateLimit(ctx, 'eventCreate', String(viewer._id))

    const slug = await findUniqueSlug(ctx, input.name)
    const eventId = await ctx.db.insert('events', {
      ...input,
      slug,
      kind: args.kind,
      mode: args.mode,
      cityId: args.mode === 'online' ? null : args.cityId,
      lateSubmissions: args.lateSubmissions,
      createdBy: viewer._id,
      submissionCount: 0,
      submitterCount: 0,
      participantCount: 0,
      activeParticipantCount: 0,
      isListed: false,
      listedAt: null,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    })
    for (const userId of [viewer._id, ...coOrganizers]) {
      await ctx.db.insert('event_organizers', { eventId, userId, addedAt: now })
    }
    return { slug }
  },
})

export const update = mutation({
  args: { eventId: v.id('events'), ...eventInputFields },
  returns: v.null(),
  handler: async (ctx, { eventId, ...args }) => {
    const viewer = await getViewerOrThrow(ctx)
    const event = await requireOrganizer(ctx, eventId, viewer)
    await enforceRateLimit(ctx, 'eventWrite', String(viewer._id))
    const now = Date.now()
    const input = normalizeEventInput(args, now, {
      previousStartsAt: event.startsAt,
    })
    if (input.tag !== event.tag) {
      if (event.submissionCount > 0) {
        throw new ConvexError(
          'The tag cannot change after projects were submitted',
        )
      }
      if (await findActiveEventWithTag(ctx, input.tag, event._id)) {
        throw new ConvexError(`Another event already uses #${input.tag}`)
      }
    }
    if (args.cityId && !(await ctx.db.get(args.cityId))) {
      throw new ConvexError('City not found')
    }
    await ctx.db.patch(event._id, {
      ...input,
      kind: args.kind,
      mode: args.mode,
      cityId: args.mode === 'online' ? null : args.cityId,
      lateSubmissions: args.lateSubmissions,
      updatedAt: now,
    })
    return null
  },
})

export const remove = mutation({
  args: { eventId: v.id('events') },
  returns: v.null(),
  handler: async (ctx, args) => {
    const viewer = await getViewerOrThrow(ctx)
    const event = await requireOrganizer(ctx, args.eventId, viewer)
    const now = Date.now()
    await ctx.db.patch(event._id, {
      deletedAt: now,
      isListed: false,
      updatedAt: now,
    })
    return null
  },
})

export const addOrganizer = mutation({
  args: { eventId: v.id('events'), username: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const viewer = await getViewerOrThrow(ctx)
    const event = await requireOrganizer(ctx, args.eventId, viewer)
    await enforceRateLimit(ctx, 'eventWrite', String(viewer._id))
    const user = await requireBuilderByUsername(ctx, args.username)
    if (await isOrganizer(ctx, event._id, user._id)) return null
    const rows = await getOrganizerRows(ctx, event._id)
    if (rows.length >= EVENT_LIMITS.organizersMax) {
      throw new ConvexError(
        `Events can have at most ${EVENT_LIMITS.organizersMax} organizers`,
      )
    }
    await ctx.db.insert('event_organizers', {
      eventId: event._id,
      userId: user._id,
      addedAt: Date.now(),
    })
    // Their submissions no longer count as outside ones; recheck.
    await clearEventRetention(ctx, event)
    return null
  },
})

export const removeOrganizer = mutation({
  args: { eventId: v.id('events'), userId: v.id('users') },
  returns: v.null(),
  handler: async (ctx, args) => {
    const viewer = await getViewerOrThrow(ctx)
    const event = await requireOrganizer(ctx, args.eventId, viewer)
    const rows = await getOrganizerRows(ctx, event._id)
    const row = rows.find((item) => item.userId === args.userId)
    if (!row) return null
    if (rows.length === 1) {
      throw new ConvexError(
        'An event needs at least one organizer; delete the event instead',
      )
    }
    await ctx.db.delete(row._id)
    return null
  },
})

export const join = mutation({
  args: { eventId: v.id('events') },
  returns: v.null(),
  handler: async (ctx, args) => {
    const viewer = await getViewerOrThrow(ctx)
    const event = await requireLiveEvent(ctx, args.eventId)
    await enforceRateLimit(ctx, 'eventWrite', String(viewer._id))
    await addParticipant(ctx, event, viewer, Date.now())
    return null
  },
})

export const leave = mutation({
  args: { eventId: v.id('events') },
  returns: v.null(),
  handler: async (ctx, args) => {
    const viewer = await getViewerOrThrow(ctx)
    const event = await requireLiveEvent(ctx, args.eventId)
    const row = await ctx.db
      .query('event_participants')
      .withIndex('by_event_user', (query) =>
        query.eq('eventId', event._id).eq('userId', viewer._id),
      )
      .unique()
    if (!row) return null
    const submissions = await ctx.db
      .query('event_submissions')
      .withIndex('by_event_submitter', (query) =>
        query.eq('eventId', event._id).eq('submittedBy', viewer._id),
      )
      .first()
    if (submissions) {
      throw new ConvexError('Withdraw your submissions before leaving')
    }
    await ctx.db.delete(row._id)
    await patchEventCounts(
      ctx,
      event,
      {
        participantCount: Math.max(0, event.participantCount - 1),
        activeParticipantCount: Math.max(
          0,
          event.activeParticipantCount - (row.hasPublicWork ? 1 : 0),
        ),
      },
      Date.now(),
    )
    return null
  },
})

export const submit = mutation({
  args: {
    eventId: v.id('events'),
    projectId: v.id('projects'),
    addTag: v.optional(v.boolean()),
  },
  // `tagged`: the project carries the event tag after this call. False when
  // the builder opted out or the project already has the maximum topics.
  returns: v.object({ isLate: v.boolean(), tagged: v.boolean() }),
  handler: async (ctx, args) => {
    const viewer = await getViewerOrThrow(ctx)
    let event = await requireLiveEvent(ctx, args.eventId)
    const project = await ctx.db.get(args.projectId)
    if (!project || project.ownerId !== viewer._id) {
      throw new ConvexError('Project not found')
    }
    if (!project.locatic.isVisible) {
      throw new ConvexError('Make the project visible before submitting it')
    }
    const now = Date.now()
    const timing = getSubmissionTiming(event, now)
    if (!timing.allowed) throw new ConvexError(timing.reason)
    await enforceRateLimit(ctx, 'eventWrite', String(viewer._id))

    const duplicate = await ctx.db
      .query('event_submissions')
      .withIndex('by_event_project', (query) =>
        query.eq('eventId', event._id).eq('projectId', project._id),
      )
      .first()
    if (duplicate) throw new ConvexError('This project is already submitted')
    const ownSubmissions = await ctx.db
      .query('event_submissions')
      .withIndex('by_event_submitter', (query) =>
        query.eq('eventId', event._id).eq('submittedBy', viewer._id),
      )
      .take(EVENT_LIMITS.submissionsPerBuilder)
    if (ownSubmissions.length >= EVENT_LIMITS.submissionsPerBuilder) {
      throw new ConvexError(
        `You can submit at most ${EVENT_LIMITS.submissionsPerBuilder} projects to an event`,
      )
    }

    const submissionId = await ctx.db.insert('event_submissions', {
      eventId: event._id,
      projectId: project._id,
      submittedBy: viewer._id,
      submittedAt: now,
      commitSha: null,
      isLate: timing.isLate,
    })
    event = (await addParticipant(ctx, event, viewer, now)).event
    await patchEventCounts(
      ctx,
      event,
      {
        submissionCount: event.submissionCount + 1,
        submitterCount:
          event.submitterCount + (ownSubmissions.length === 0 ? 1 : 0),
      },
      now,
    )

    // Tag the project with the event's tag so it also shows on #tag.
    const topics = indexedProjectTopics(project)
    let tagged = topics.includes(event.tag)
    if (args.addTag !== false && !tagged && topics.length < MAX_TOPIC_COUNT) {
      await writeProjectTags(ctx.db, project, [...topics, event.tag], now)
      tagged = true
    }

    await ctx.scheduler.runAfter(
      0,
      internal.github_actions.recordEventSubmissionCommit,
      { submissionId },
    )
    return { isLate: timing.isLate, tagged }
  },
})

export const withdraw = mutation({
  args: { submissionId: v.id('event_submissions') },
  returns: v.null(),
  handler: async (ctx, args) => {
    const viewer = await getViewerOrThrow(ctx)
    const submission = await ctx.db.get(args.submissionId)
    if (!submission) return null
    if (
      submission.submittedBy !== viewer._id &&
      !(await isOrganizer(ctx, submission.eventId, viewer._id))
    ) {
      throw new ConvexError('Submission not found')
    }
    await deleteSubmission(ctx, submission, Date.now())
    return null
  },
})

/**
 * The events a project was submitted to, newest submission first, for its
 * page. Deleted events are left out; the gallery shows the same pairing.
 */
export const forProject = query({
  args: { projectId: v.id('projects') },
  returns: v.array(
    v.object({
      slug: v.string(),
      name: v.string(),
      tag: v.string(),
      submittedAt: v.number(),
      isLate: v.boolean(),
    }),
  ),
  handler: async (ctx, args) => {
    const project = await ctx.db.get(args.projectId)
    if (!project?.locatic.isVisible) return []
    const rows = await ctx.db
      .query('event_submissions')
      .withIndex('by_project', (query) => query.eq('projectId', project._id))
      .order('desc')
      .take(20)
    const seen = new Set<string>()
    const events = []
    for (const row of rows) {
      if (seen.has(String(row.eventId))) continue
      seen.add(String(row.eventId))
      const event = await ctx.db.get(row.eventId)
      if (!event || !isEventPubliclyReadable(event)) continue
      events.push({
        slug: event.slug,
        name: event.name,
        tag: event.tag,
        submittedAt: row.submittedAt,
        isLate: row.isLate,
      })
    }
    return events
  },
})

// ---------------------------------------------------------------------------
// Inactive events

const PURGE_BATCH = 50
const PURGE_ROW_BUDGET = 1_000
/** Submissions read per event looking for one from outside the organizers. */
const OUTSIDE_SUBMISSION_SCAN = 200

/**
 * Deletes events no builder outside the organizers submitted to, once their
 * deadline is `EMPTY_EVENT_GRACE_MS` behind, with their organizer,
 * participant and submission rows. An event its organizers alone submitted
 * to never really happened, and keeping it would let anyone hold a tag and
 * a page forever by submitting their own project. Events with an outside
 * submission are marked retained and skipped until something could change
 * that. Runs daily and continues itself until done.
 */
export const purgeInactive = internalMutation({
  args: {},
  returns: v.object({ deleted: v.number(), retained: v.number() }),
  handler: async (ctx) => {
    const now = Date.now()
    const events = await ctx.db
      .query('events')
      .withIndex('by_retained_deadline', (query) =>
        query
          .eq('retainedAt', undefined)
          .lt('submissionDeadline', now - EMPTY_EVENT_GRACE_MS),
      )
      .take(PURGE_BATCH)
    let deleted = 0
    let retained = 0
    let more = false
    for (const event of events) {
      const organizers = await ctx.db
        .query('event_organizers')
        .withIndex('by_event_user', (query) => query.eq('eventId', event._id))
        .take(PURGE_ROW_BUDGET)
      const organizerIds = new Set(organizers.map((row) => row.userId))
      const submissions = await ctx.db
        .query('event_submissions')
        .withIndex('by_event_submitted', (query) =>
          query.eq('eventId', event._id),
        )
        .take(OUTSIDE_SUBMISSION_SCAN)
      if (submissions.some((row) => !organizerIds.has(row.submittedBy))) {
        await ctx.db.patch(event._id, { retainedAt: now })
        retained += 1
        continue
      }
      // Organizers' own submissions go first, all of them, before the
      // organizer rows that tell them apart from outside ones.
      if (submissions.length === OUTSIDE_SUBMISSION_SCAN) {
        await Promise.all(submissions.map((row) => ctx.db.delete(row._id)))
        more = true
        break
      }
      // Participant lists can be long: delete a bounded slice per run and
      // leave the event, still matching, for the next one.
      const participants = await ctx.db
        .query('event_participants')
        .withIndex('by_event_user', (query) => query.eq('eventId', event._id))
        .take(PURGE_ROW_BUDGET)
      const rows = [...submissions, ...organizers, ...participants]
      await Promise.all(
        rows.slice(0, PURGE_ROW_BUDGET).map((row) => ctx.db.delete(row._id)),
      )
      if (rows.length > PURGE_ROW_BUDGET) {
        more = true
        break
      }
      await ctx.db.delete(event._id)
      deleted += 1
    }
    if (more || events.length === PURGE_BATCH) {
      await ctx.scheduler.runAfter(0, internal.events.purgeInactive, {})
    }
    return { deleted, retained }
  },
})

// ---------------------------------------------------------------------------
// Commit recording

export const submissionCommitTarget = internalQuery({
  args: { submissionId: v.id('event_submissions') },
  returns: v.union(
    v.null(),
    v.object({
      fullName: v.string(),
      submittedAt: v.number(),
      clerkId: v.union(v.string(), v.null()),
    }),
  ),
  handler: async (ctx, args) => {
    const submission = await ctx.db.get(args.submissionId)
    if (!submission || submission.commitSha !== null) return null
    const project = await ctx.db.get(submission.projectId)
    if (!project) return null
    const submitter = await ctx.db.get(submission.submittedBy)
    return {
      fullName: project.github.fullName,
      submittedAt: submission.submittedAt,
      clerkId:
        submitter && !isProfileGone(submitter) ? submitter.clerkId : null,
    }
  },
})

export const setSubmissionCommit = internalMutation({
  args: { submissionId: v.id('event_submissions'), commitSha: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const submission = await ctx.db.get(args.submissionId)
    if (!submission || submission.commitSha !== null) return null
    if (!/^[0-9a-f]{40}$/.test(args.commitSha)) return null
    await ctx.db.patch(submission._id, { commitSha: args.commitSha })
    return null
  },
})
