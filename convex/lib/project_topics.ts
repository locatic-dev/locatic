import type { Doc, Id } from '../_generated/dataModel'
import type { DatabaseReader, DatabaseWriter } from '../_generated/server'
import { buildPostSearchText } from './posts'
import { normalizeProjectTopic } from './topics'

export const MAX_TOPIC_COUNT = 20
const MAX_TOPIC_LENGTH = 50

/**
 * The topics a project is indexed under. Unlike `getProjectTopics` this
 * never throws: rows written before the current topic rules (or GitHub
 * topics that break them) drop the invalid entries instead of failing the
 * write that triggered the sync.
 */
export function indexedProjectTopics(project: Doc<'projects'>): string[] {
  const source = project.locatic.tags.length
    ? project.locatic.tags
    : project.github.topics
  const topics: string[] = []
  for (const raw of source) {
    const topic = normalizeProjectTopic(raw)
    if (
      !topic ||
      topic.length > MAX_TOPIC_LENGTH ||
      /^\d+$/.test(topic) ||
      topics.includes(topic)
    ) {
      continue
    }
    topics.push(topic)
    if (topics.length === MAX_TOPIC_COUNT) break
  }
  return topics
}

/** Normalizes a `#tag` or `tag` query; null when it cannot be a topic. */
export function parseTagQuery(raw: string): string | null {
  const topic = normalizeProjectTopic(raw.trim().replace(/^#+/, ''))
  if (!topic || topic.length > MAX_TOPIC_LENGTH || /^\d+$/.test(topic)) {
    return null
  }
  return topic
}

async function adjustTopicCount(
  db: DatabaseWriter,
  topic: string,
  delta: 1 | -1,
  now: number,
) {
  const row = await db
    .query('topics')
    .withIndex('by_topic', (query) => query.eq('topic', topic))
    .unique()
  if (!row) {
    if (delta > 0) {
      await db.insert('topics', {
        topic,
        projectCount: 1,
        lastUsedAt: now,
        recentCount: 0,
        trendScore: 0,
      })
    }
    return
  }
  const projectCount = Math.max(0, row.projectCount + delta)
  if (projectCount === 0) {
    await db.delete(row._id)
    return
  }
  await db.patch(row._id, {
    projectCount,
    ...(delta > 0 ? { lastUsedAt: Math.max(row.lastUsedAt, now) } : {}),
  })
}

/**
 * Brings `project_topics` (and the `topics` counters) in line with the
 * project's current topics. Hidden projects hold no rows, so a hidden
 * repository's topics never surface in tag pages or autocomplete. Call it
 * after every write that changes topics or visibility.
 */
export async function syncProjectTopics(
  db: DatabaseWriter,
  project: Doc<'projects'>,
  { addedAt = Date.now() }: { addedAt?: number } = {},
) {
  const desired = new Set(
    project.locatic.isVisible ? indexedProjectTopics(project) : [],
  )
  const existing = await db
    .query('project_topics')
    .withIndex('by_project', (query) => query.eq('projectId', project._id))
    // A project holds at most MAX_TOPIC_COUNT rows; the slack covers rows
    // written under older rules.
    .take(MAX_TOPIC_COUNT * 3)
  const existingTopics = new Set<string>()
  const removedTopics = new Set<string>()
  let changed = false

  for (const row of existing) {
    if (desired.has(row.topic) && !existingTopics.has(row.topic)) {
      existingTopics.add(row.topic)
      continue
    }
    await db.delete(row._id)
    if (!desired.has(row.topic) && !removedTopics.has(row.topic)) {
      removedTopics.add(row.topic)
      await adjustTopicCount(db, row.topic, -1, addedAt)
    }
    changed = true
  }

  for (const topic of desired) {
    if (existingTopics.has(topic)) continue
    await db.insert('project_topics', {
      projectId: project._id,
      ownerId: project.ownerId,
      topic,
      addedAt,
    })
    await adjustTopicCount(db, topic, 1, addedAt)
    changed = true
  }

  return changed
}

export async function removeProjectTopics(
  db: DatabaseWriter,
  projectId: Id<'projects'>,
) {
  const rows = await db
    .query('project_topics')
    .withIndex('by_project', (query) => query.eq('projectId', projectId))
    .take(MAX_TOPIC_COUNT * 3)
  const seen = new Set<string>()
  for (const row of rows) {
    await db.delete(row._id)
    if (seen.has(row.topic)) continue
    seen.add(row.topic)
    await adjustTopicCount(db, row.topic, -1, Date.now())
  }
}

/**
 * Replaces a project's Locatic topics and keeps every denormalized copy in
 * step: the project row, its posts' topic and search fields, and the topic
 * index. Returns the stored project.
 */
export async function writeProjectTags(
  db: DatabaseWriter,
  project: Doc<'projects'>,
  topics: string[],
  now = Date.now(),
) {
  await db.patch(project._id, {
    locatic: {
      ...project.locatic,
      tags: topics,
      topicsEditedAt: now,
    },
    updatedAt: now,
  })

  const posts = await db
    .query('posts')
    .withIndex('by_project_deleted_created', (query) =>
      query.eq('projectId', project._id).eq('deletedAt', null),
    )
    .collect()

  await Promise.all(
    posts.map((post) =>
      db.patch(post._id, {
        projectTopics: topics,
        searchText: buildPostSearchText({
          body: post.body,
          projectFullName: project.github.fullName,
          topics,
        }),
      }),
    ),
  )

  const updated = await db.get(project._id)
  if (updated) await syncProjectTopics(db, updated, { addedAt: now })
  return updated
}

export async function getTopicRow(db: DatabaseReader, topic: string) {
  return await db
    .query('topics')
    .withIndex('by_topic', (query) => query.eq('topic', topic))
    .unique()
}
