import { paginationOptsValidator } from 'convex/server'
import { v } from 'convex/values'

import { internal } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import {
  internalMutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from './_generated/server'
import { getViewerFromAuth } from './lib/auth'
import { createCityStatsChanges } from './lib/cityStats'
import { listEventsForTag } from './lib/events'
import { clampExplorePaginationOpts } from './lib/explore'
import {
  getTopicRow,
  parseTagQuery,
  syncProjectTopics,
} from './lib/project_topics'
import {
  buildProjectCardPreview,
  projectCardPreviewValidator,
} from './lib/project_previews'
import { buildProjectExploreOwner, isOwnerDiscoverable } from './lib/snapshots'
import { isCityMember } from './lib/visibility'

const DAY_MS = 24 * 60 * 60 * 1000
const TREND_WINDOW_MS = 7 * DAY_MS
const TREND_SCAN_LIMIT = 4_000
const TREND_MIN_OWNERS = 2
const TRENDING_SIZE = 12
const SUGGEST_SCAN_LIMIT = 40

/**
 * Tags so broad they say nothing about what was built. They still work as
 * tags and tag pages; they are only kept out of the trending list.
 */
const GENERIC_TOPICS = new Set([
  'ai',
  'api',
  'app',
  'backend',
  'c',
  'cpp',
  'css',
  'developer-tools',
  'frontend',
  'go',
  'golang',
  'hacktoberfest',
  'html',
  'java',
  'javascript',
  'machine-learning',
  'nextjs',
  'nodejs',
  'open-source',
  'portfolio',
  'python',
  'react',
  'rust',
  'tailwindcss',
  'typescript',
  'web',
  'website',
])

async function loadEligibleTagProject(
  ctx: QueryCtx,
  projectId: Id<'projects'>,
  cityIds: ReadonlyArray<Id<'cities'>>,
) {
  const project = await ctx.db.get(projectId)
  if (!project?.locatic.isVisible || !project.exploreOwner.isEligible) {
    return null
  }
  const owner = await ctx.db.get(project.ownerId)
  if (!owner || !isOwnerDiscoverable(owner)) return null
  if (
    cityIds.length > 0 &&
    !cityIds.some((cityId) => isCityMember(owner, cityId))
  ) {
    return null
  }
  return { project, owner }
}

/**
 * Projects tagged `#tag`, newest tag first. Global by default: owners
 * without a city still appear, because the tag is what they opted into.
 * `cityIds` narrows to members of those cities. Pages can come back short
 * when rows fail the live eligibility check.
 */
export const listProjects = query({
  args: {
    tag: v.string(),
    cityIds: v.optional(v.array(v.id('cities'))),
    paginationOpts: paginationOptsValidator,
  },
  returns: v.object({
    page: v.array(projectCardPreviewValidator),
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
    const tag = parseTagQuery(args.tag)
    if (!tag) {
      return { page: [], isDone: true, continueCursor: '' }
    }
    const viewer = await getViewerFromAuth(ctx)
    const rows = await ctx.db
      .query('project_topics')
      .withIndex('by_topic_added', (query) => query.eq('topic', tag))
      .order('desc')
      .paginate(clampExplorePaginationOpts(args.paginationOpts))
    const cityIds = args.cityIds ?? []
    const loaded = await Promise.all(
      rows.page.map((row) =>
        loadEligibleTagProject(ctx, row.projectId, cityIds),
      ),
    )
    const page = await Promise.all(
      loaded
        .filter((item) => item !== null)
        .map(({ project, owner }) =>
          buildProjectCardPreview(ctx.db, project, {
            audience: 'public',
            owner,
            signals: { viewerId: viewer?._id ?? null },
          }),
        ),
    )
    return {
      page,
      isDone: rows.isDone,
      continueCursor: rows.continueCursor,
      splitCursor: rows.splitCursor,
      pageStatus: rows.pageStatus,
    }
  },
})

const tagEventValidator = v.object({
  slug: v.string(),
  name: v.string(),
  startsAt: v.number(),
  endsAt: v.number(),
  submissionCount: v.number(),
})

/** Header facts for a tag page; null when nothing uses the tag. */
export const summary = query({
  args: { tag: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      tag: v.string(),
      projectCount: v.number(),
      lastUsedAt: v.union(v.number(), v.null()),
      isTrending: v.boolean(),
      events: v.array(tagEventValidator),
    }),
  ),
  handler: async (ctx, args) => {
    const tag = parseTagQuery(args.tag)
    if (!tag) return null
    const [row, events] = await Promise.all([
      getTopicRow(ctx.db, tag),
      listEventsForTag(ctx.db, tag, Date.now()),
    ])
    if (!row && events.length === 0) return null
    return {
      tag,
      projectCount: row?.projectCount ?? 0,
      lastUsedAt: row?.lastUsedAt ?? null,
      isTrending: (row?.trendScore ?? 0) > 0,
      events: events.map((event) => ({
        slug: event.slug,
        name: event.name,
        startsAt: event.startsAt,
        endsAt: event.endsAt,
        submissionCount: event.submissionCount,
      })),
    }
  },
})

const topicCountValidator = v.object({
  topic: v.string(),
  projectCount: v.number(),
})

/** Autocomplete: existing tags starting with `prefix`, most used first. */
export const suggest = query({
  args: { prefix: v.string(), limit: v.optional(v.number()) },
  returns: v.array(topicCountValidator),
  handler: async (ctx, args) => {
    const prefix = parseTagQuery(args.prefix)
    if (!prefix) return []
    const limit = Math.min(Math.max(Math.floor(args.limit ?? 6), 1), 12)
    const rows = await ctx.db
      .query('topics')
      .withIndex('by_topic', (query) =>
        query.gte('topic', prefix).lt('topic', `${prefix}\uffff`),
      )
      .take(SUGGEST_SCAN_LIMIT)
    return rows
      .sort(
        (left, right) =>
          right.projectCount - left.projectCount ||
          left.topic.localeCompare(right.topic),
      )
      .slice(0, limit)
      .map((row) => ({ topic: row.topic, projectCount: row.projectCount }))
  },
})

/** Tags picking up new projects this week, from the hourly refresh. */
export const trending = query({
  args: { limit: v.optional(v.number()) },
  returns: v.array(
    v.object({
      topic: v.string(),
      projectCount: v.number(),
      recentCount: v.number(),
    }),
  ),
  handler: async (ctx, args) => {
    const limit = Math.min(Math.max(Math.floor(args.limit ?? 8), 1), 12)
    const rows = await ctx.db
      .query('topics')
      .withIndex('by_trend', (query) => query.gt('trendScore', 0))
      .order('desc')
      .take(limit)
    return rows.map((row) => ({
      topic: row.topic,
      projectCount: row.projectCount,
      recentCount: row.recentCount,
    }))
  },
})

export function scoreTrendingTopics(
  rows: ReadonlyArray<Pick<Doc<'project_topics'>, 'topic' | 'ownerId'>>,
  totalsByTopic: ReadonlyMap<string, number>,
) {
  const byTopic = new Map<string, { count: number; owners: Set<string> }>()
  for (const row of rows) {
    if (GENERIC_TOPICS.has(row.topic)) continue
    const entry = byTopic.get(row.topic) ?? { count: 0, owners: new Set() }
    entry.count += 1
    entry.owners.add(String(row.ownerId))
    byTopic.set(row.topic, entry)
  }
  return [...byTopic.entries()]
    .filter(([, entry]) => entry.owners.size >= TREND_MIN_OWNERS)
    .map(([topic, entry]) => {
      // Recent use, weighted by how much of the tag's use is recent: a new
      // event tag outranks an old tag that gained the same few projects.
      const total = Math.max(totalsByTopic.get(topic) ?? entry.count, 1)
      const recentShare = Math.min(entry.count / total, 1)
      return {
        topic,
        recentCount: entry.count,
        trendScore: Math.round(entry.owners.size * (0.5 + recentShare) * 100),
      }
    })
    .sort(
      (left, right) =>
        right.trendScore - left.trendScore ||
        left.topic.localeCompare(right.topic),
    )
    .slice(0, TRENDING_SIZE)
}

async function refreshTrendingTopics(ctx: MutationCtx, now: number) {
  const recentRows = await ctx.db
    .query('project_topics')
    .withIndex('by_added', (query) =>
      query.gte('addedAt', now - TREND_WINDOW_MS),
    )
    .order('desc')
    .take(TREND_SCAN_LIMIT)
  const topicNames = [...new Set(recentRows.map((row) => row.topic))]
  const topicRows = new Map(
    (
      await Promise.all(topicNames.map((topic) => getTopicRow(ctx.db, topic)))
    ).flatMap((row) => (row ? [[row.topic, row] as const] : [])),
  )
  const scored = scoreTrendingTopics(
    recentRows,
    new Map(
      [...topicRows.values()].map((row) => [row.topic, row.projectCount]),
    ),
  )
  const nextByTopic = new Map(scored.map((entry) => [entry.topic, entry]))

  const previous = await ctx.db
    .query('topics')
    .withIndex('by_trend', (query) => query.gt('trendScore', 0))
    .take(100)
  for (const row of previous) {
    if (!nextByTopic.has(row.topic)) {
      await ctx.db.patch(row._id, { trendScore: 0, recentCount: 0 })
    }
  }
  for (const entry of scored) {
    const row = topicRows.get(entry.topic)
    if (row) {
      await ctx.db.patch(row._id, {
        recentCount: entry.recentCount,
        trendScore: entry.trendScore,
      })
    }
  }
  return scored.length
}

export const refreshTrending = internalMutation({
  args: {},
  returns: v.number(),
  handler: async (ctx) => await refreshTrendingTopics(ctx, Date.now()),
})

/**
 * One-off, resumable backfill for the tag index: re-derives each project's
 * `exploreOwner` (owners without a city became globally eligible) and seeds
 * `project_topics`/`topics`. Run once after deploy:
 * `npx convex run tags:backfillTopicIndex`.
 */
export const backfillTopicIndex = internalMutation({
  args: {
    cursor: v.optional(v.union(v.string(), v.null())),
    limit: v.optional(v.number()),
  },
  returns: v.object({
    scanned: v.number(),
    eligibilityPatched: v.number(),
    topicsSynced: v.number(),
    isDone: v.boolean(),
  }),
  handler: async (ctx, args) => {
    const limit = Math.min(Math.max(Math.floor(args.limit ?? 50), 1), 100)
    const page = await ctx.db
      .query('projects')
      .paginate({ cursor: args.cursor ?? null, numItems: limit })
    let eligibilityPatched = 0
    let topicsSynced = 0
    const cityStats = createCityStatsChanges()

    for (const project of page.page) {
      const owner = await ctx.db.get(project.ownerId)
      let current = project
      if (owner) {
        const exploreOwner = buildProjectExploreOwner(
          owner,
          project.locatic.isVisible,
        )
        if (
          exploreOwner.isEligible !== project.exploreOwner.isEligible ||
          exploreOwner.cityId !== project.exploreOwner.cityId ||
          exploreOwner.appearInExplore !==
            project.exploreOwner.appearInExplore ||
          exploreOwner.isActive !== project.exploreOwner.isActive
        ) {
          await cityStats.moveProject(ctx.db, project, project, {
            exploreOwner,
          })
          await ctx.db.patch(project._id, { exploreOwner })
          current = { ...project, exploreOwner }
          eligibilityPatched += 1
        }
      }
      if (
        await syncProjectTopics(ctx.db, current, {
          addedAt: project.addedToLocaticAt,
        })
      ) {
        topicsSynced += 1
      }
    }
    await cityStats.apply(ctx.db)

    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.tags.backfillTopicIndex, {
        cursor: page.continueCursor,
        limit,
      })
    } else {
      await refreshTrendingTopics(ctx, Date.now())
    }

    return {
      scanned: page.page.length,
      eligibilityPatched,
      topicsSynced,
      isDone: page.isDone,
    }
  },
})
