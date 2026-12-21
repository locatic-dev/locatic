import rateLimiterTest from '@convex-dev/rate-limiter/test'
import { convexTest, type TestConvex } from 'convex-test'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { api, internal } from './_generated/api'
import type { Id } from './_generated/dataModel'
import {
  DAY_MS,
  NOW,
  daysAgo,
  fixtureClerkId,
  purgeFixtureAccount,
  seedCities,
  seedProject,
  seedUser,
} from './__tests__/fixtures.helpers'
import { EMPTY_EVENT_GRACE_MS } from './lib/events'
import schema from './schema'
import { scoreTrendingTopics } from './tags'

const modules = import.meta.glob('./**/*.ts')
const PAGE = { numItems: 50, cursor: null }
type T = TestConvex<typeof schema>

function as(t: T, username: string) {
  return t.withIdentity({ subject: fixtureClerkId(username) })
}

async function indexTopics(t: T) {
  await t.mutation(internal.tags.backfillTopicIndex, { limit: 100 })
}

async function tagPage(t: T, tag: string, username?: string) {
  const client = username ? as(t, username) : t
  const result = await client.query(api.tags.listProjects, {
    tag,
    paginationOpts: PAGE,
  })
  return result.page.map((project) => project.fullName)
}

function eventArgs(overrides: Record<string, unknown> = {}) {
  return {
    name: 'Build Weekend Bengaluru',
    description: 'Two days of building.',
    tag: '#buildweekend26',
    kind: 'build_weekend' as const,
    mode: 'online' as const,
    cityId: null,
    startsAt: NOW - DAY_MS,
    endsAt: NOW + DAY_MS,
    submissionDeadline: NOW + 2 * DAY_MS,
    lateSubmissions: 'allow' as const,
    links: [{ url: 'lu.ma/buildweekend', title: null }],
    ...overrides,
  }
}

describe('tags', () => {
  let t: T

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW })
    t = convexTest(schema, modules)
    rateLimiterTest.register(t)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('lists projects of builders without a city on the tag page', async () => {
    const cities = await seedCities(t)
    const cityless = await seedUser(t, { username: 'nocity', cityId: null })
    const located = await seedUser(t, {
      username: 'located',
      cityId: cities.bengaluru,
    })
    const optedOut = await seedUser(t, {
      username: 'optedout',
      appearInExplore: false,
    })
    await seedProject(t, {
      ownerId: cityless,
      name: 'alpha',
      githubTopics: ['HackX 2026'],
    })
    await seedProject(t, {
      ownerId: located,
      name: 'beta',
      githubTopics: ['hackx-2026'],
    })
    await seedProject(t, {
      ownerId: located,
      name: 'hidden',
      githubTopics: ['hackx-2026'],
      isVisible: false,
    })
    await seedProject(t, {
      ownerId: optedOut,
      name: 'gamma',
      githubTopics: ['hackx-2026'],
    })
    await indexTopics(t)

    expect((await tagPage(t, '#hackx-2026')).sort()).toEqual([
      'located/beta',
      'nocity/alpha',
    ])
    // A city filter keeps only that city's members.
    const scoped = await t.query(api.tags.listProjects, {
      tag: 'hackx-2026',
      cityIds: [cities.bengaluru],
      paginationOpts: PAGE,
    })
    expect(scoped.page.map((project) => project.fullName)).toEqual([
      'located/beta',
    ])
    // Hidden projects never hold tag rows, so they do not count either.
    expect(
      await t.query(api.tags.summary, { tag: 'hackx-2026' }),
    ).toMatchObject({ tag: 'hackx-2026', projectCount: 3 })
  })

  it('keeps the tag index in step with topic edits', async () => {
    const owner = await seedUser(t, { username: 'ada' })
    const projectId = await seedProject(t, {
      ownerId: owner,
      name: 'engine',
      githubTopics: ['maps'],
    })
    await indexTopics(t)

    await as(t, 'ada').mutation(api.projects.updateTopics, {
      projectId,
      topics: ['maps', 'mapmaking', 'geo'],
    })
    expect(await t.query(api.tags.suggest, { prefix: '#map' })).toEqual([
      { topic: 'mapmaking', projectCount: 1 },
      { topic: 'maps', projectCount: 1 },
    ])

    await as(t, 'ada').mutation(api.projects.updateTopics, {
      projectId,
      topics: ['geo'],
    })
    expect(await t.query(api.tags.suggest, { prefix: 'map' })).toEqual([])
    expect(await tagPage(t, 'geo')).toEqual(['ada/engine'])

    await as(t, 'ada').mutation(api.projects.updateVisibility, {
      projectId,
      isVisible: false,
    })
    expect(await tagPage(t, 'geo')).toEqual([])
    expect(await t.query(api.tags.suggest, { prefix: 'geo' })).toEqual([])
  })

  it('finds #tag matches in search beyond the most recent projects', async () => {
    const viewer = await seedUser(t, { username: 'viewer' })
    const owner = await seedUser(t, { username: 'old', cityId: null })
    await seedProject(t, {
      ownerId: owner,
      name: 'ancient',
      githubTopics: ['rare-tag'],
      addedAt: daysAgo(400),
    })
    const filler = await seedUser(t, { username: 'filler' })
    for (let index = 0; index < 60; index += 1) {
      await seedProject(t, {
        ownerId: filler,
        name: `filler-${index}`,
        addedAt: daysAgo(index),
      })
    }
    await indexTopics(t)
    void viewer

    const result = await as(t, 'viewer').query(api.explore.searchProjects, {
      q: '#rare-tag',
    })
    expect(result.projects.map((project) => project.fullName)).toEqual([
      'old/ancient',
    ])
    const plain = await as(t, 'viewer').query(api.explore.searchProjects, {
      q: 'rare-tag',
    })
    expect(plain.projects.map((project) => project.fullName)).toContain(
      'old/ancient',
    )
  })

  it('trends tags used by several builders and skips generic ones', () => {
    const rows = [
      { topic: 'hackx', ownerId: 'a' },
      { topic: 'hackx', ownerId: 'b' },
      { topic: 'solo', ownerId: 'a' },
      { topic: 'solo', ownerId: 'a' },
      { topic: 'react', ownerId: 'a' },
      { topic: 'react', ownerId: 'b' },
    ] as unknown as Parameters<typeof scoreTrendingTopics>[0]
    expect(
      scoreTrendingTopics(rows, new Map([['hackx', 2]])).map(
        (entry) => entry.topic,
      ),
    ).toEqual(['hackx'])
  })
})

describe('events', () => {
  let t: T
  let organizer: Id<'users'>

  beforeEach(async () => {
    vi.useFakeTimers({ now: NOW })
    t = convexTest(schema, modules)
    rateLimiterTest.register(t)
    organizer = await seedUser(t, { username: 'org' })
    await seedProject(t, { ownerId: organizer, name: 'org-project' })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  async function createEvent(overrides: Record<string, unknown> = {}) {
    const { slug } = await as(t, 'org').mutation(
      api.events.create,
      eventArgs(overrides),
    )
    const event = await t.query(api.events.getBySlug, { slug })
    return event!
  }

  async function builder(username: string) {
    const userId = await seedUser(t, { username, cityId: null })
    const projectId = await seedProject(t, {
      ownerId: userId,
      name: `${username}-app`,
    })
    return { userId, projectId }
  }

  it('names the event city in full so same-named cities stay distinct', async () => {
    const cities = await seedCities(t)
    const event = await createEvent({
      mode: 'in_person',
      cityId: cities.bengaluru,
    })
    expect(event.cityName).toBe('Bengaluru, Karnataka, India')
  })

  it('adds co-organizers picked while creating the event', async () => {
    await seedUser(t, { username: 'alice', cityId: null })
    await seedUser(t, { username: 'bob', cityId: null })
    const event = await createEvent({
      // Duplicates, a leading @ and the creator are all fine.
      coOrganizerUsernames: ['alice', '@bob', 'alice', 'org'],
    })
    expect(event.organizers.map((person) => person.username).sort()).toEqual([
      'alice',
      'bob',
      'org',
    ])
  })

  it('rejects co-organizers past the limit or no longer on locatic', async () => {
    const extras = ['a1', 'a2', 'a3', 'a4', 'a5']
    const ids = await Promise.all(
      extras.map((username) => seedUser(t, { username, cityId: null })),
    )
    await expect(createEvent({ coOrganizerUsernames: extras })).rejects.toThrow(
      /at most 5 organizers/,
    )
    await expect(
      createEvent({ coOrganizerUsernames: ['nobody-here'] }),
    ).rejects.toThrow(/No Locatic builder named @nobody-here/)

    await purgeFixtureAccount(t, ids[0])
    await expect(createEvent({ coOrganizerUsernames: ['a1'] })).rejects.toThrow(
      /No Locatic builder named @a1/,
    )

    // A rejected create leaves no event behind.
    expect(await t.run((ctx) => ctx.db.query('events').collect())).toEqual([])
  })

  it('requires public work to create an event and unique tags', async () => {
    await seedUser(t, { username: 'newbie' })
    await expect(
      as(t, 'newbie').mutation(api.events.create, eventArgs()),
    ).rejects.toThrow(/at least one public project/)

    const event = await createEvent()
    expect(event).toMatchObject({
      slug: 'build-weekend-bengaluru',
      tag: 'buildweekend26',
      isListed: false,
      phase: 'live',
      links: [{ kind: 'luma', url: 'https://lu.ma/buildweekend' }],
    })
    expect(event.organizers.map((person) => person.username)).toEqual(['org'])

    await expect(
      as(t, 'org').mutation(
        api.events.create,
        eventArgs({ name: 'Another one' }),
      ),
    ).rejects.toThrow(/already uses #buildweekend26/)
    expect(
      await t.query(api.events.tagAvailability, { tag: 'BuildWeekend26' }),
    ).toMatchObject({ takenBy: { slug: 'build-weekend-bengaluru' } })
  })

  it('rejects http links and impossible dates', async () => {
    await expect(
      as(t, 'org').mutation(
        api.events.create,
        eventArgs({ links: [{ url: 'http://devpost.com/x', title: null }] }),
      ),
    ).rejects.toThrow(/https/)
    await expect(
      as(t, 'org').mutation(
        api.events.create,
        eventArgs({ submissionDeadline: NOW }),
      ),
    ).rejects.toThrow(/deadline/)
  })

  it('records submissions, tags the project and lists after three builders', async () => {
    const event = await createEvent()
    const builders = await Promise.all(
      ['b1', 'b2', 'b3'].map((name) => builder(name)),
    )

    for (const [index, item] of builders.entries()) {
      await as(t, `b${index + 1}`).mutation(api.events.submit, {
        eventId: event._id,
        projectId: item.projectId,
      })
    }

    const listed = await t.query(api.events.getBySlug, { slug: event.slug })
    expect(listed).toMatchObject({
      isListed: true,
      submissionCount: 3,
      submitterCount: 3,
      participantCount: 3,
    })
    const project = await t.run((ctx) => ctx.db.get(builders[0]!.projectId))
    expect(project?.locatic.tags).toContain('buildweekend26')
    expect((await tagPage(t, 'buildweekend26')).length).toBe(3)

    const gallery = await t.query(api.events.listSubmissions, {
      eventId: event._id,
      paginationOpts: PAGE,
    })
    expect(gallery.page.map((row) => row.submittedAt)).toEqual([NOW, NOW, NOW])
    expect(
      (await t.query(api.events.list, { filter: 'now' })).map(
        (item) => item.slug,
      ),
    ).toEqual([event.slug])

    await expect(
      as(t, 'b1').mutation(api.events.submit, {
        eventId: event._id,
        projectId: builders[0]!.projectId,
      }),
    ).rejects.toThrow(/already submitted/)
    await expect(
      as(t, 'b1').mutation(api.events.submit, {
        eventId: event._id,
        projectId: builders[1]!.projectId,
      }),
    ).rejects.toThrow(/Project not found/)

    const submissionId = gallery.page.find(
      (row) => row.project.fullName === 'b1/b1-app',
    )!.submissionId
    await as(t, 'b1').mutation(api.events.withdraw, { submissionId })
    expect(
      await t.query(api.events.getBySlug, { slug: event.slug }),
    ).toMatchObject({ submissionCount: 2, submitterCount: 2, isListed: true })
  })

  it('adds the event tag by default and keeps tags the builder adds', async () => {
    const event = await createEvent()
    const userId = await seedUser(t, { username: 'tagger', cityId: null })
    const projectId = await seedProject(t, {
      ownerId: userId,
      name: 'tagger-app',
      githubTopics: ['react'],
    })

    await expect(
      as(t, 'tagger').mutation(api.events.submit, {
        eventId: event._id,
        projectId,
      }),
    ).resolves.toEqual({ isLate: false, tagged: true })
    let project = await t.run((ctx) => ctx.db.get(projectId))
    expect(project?.locatic.tags).toEqual(['react', 'buildweekend26'])

    // Builders can add their own tags next to the event's.
    await as(t, 'tagger').mutation(api.projects.updateTopics, {
      projectId,
      topics: [...project!.locatic.tags, 'ai', 'devtools'],
    })
    project = await t.run((ctx) => ctx.db.get(projectId))
    expect(project?.locatic.tags).toEqual([
      'react',
      'buildweekend26',
      'ai',
      'devtools',
    ])
    expect(await tagPage(t, 'buildweekend26')).toEqual(['tagger/tagger-app'])
    expect(await tagPage(t, 'devtools')).toEqual(['tagger/tagger-app'])

    // Opting out leaves the topics alone.
    const second = await seedProject(t, { ownerId: userId, name: 'second' })
    await expect(
      as(t, 'tagger').mutation(api.events.submit, {
        eventId: event._id,
        projectId: second,
        addTag: false,
      }),
    ).resolves.toEqual({ isLate: false, tagged: false })
  })

  it('reports when a full topic list leaves no room for the event tag', async () => {
    const event = await createEvent()
    const { projectId } = await builder('full')
    const topics = Array.from({ length: 20 }, (_, index) => `topic-${index}`)
    await as(t, 'full').mutation(api.projects.updateTopics, {
      projectId,
      topics,
    })

    await expect(
      as(t, 'full').mutation(api.events.submit, {
        eventId: event._id,
        projectId,
      }),
    ).resolves.toEqual({ isLate: false, tagged: false })
    const project = await t.run((ctx) => ctx.db.get(projectId))
    expect(project?.locatic.tags).toEqual(topics)
  })

  it('enforces the submission window and marks late work', async () => {
    const upcoming = await createEvent({
      tag: 'later',
      name: 'Later jam',
      startsAt: NOW + DAY_MS,
      endsAt: NOW + 2 * DAY_MS,
      submissionDeadline: NOW + 3 * DAY_MS,
    })
    const { projectId } = await builder('early')
    await expect(
      as(t, 'early').mutation(api.events.submit, {
        eventId: upcoming._id,
        projectId,
      }),
    ).rejects.toThrow(/open when the event starts/)

    const ended = await createEvent({
      tag: 'ended-jam',
      name: 'Ended jam',
      startsAt: NOW - 3 * DAY_MS,
      endsAt: NOW - 2 * DAY_MS,
      submissionDeadline: NOW - DAY_MS,
    })
    expect(
      await as(t, 'early').mutation(api.events.submit, {
        eventId: ended._id,
        projectId,
      }),
    ).toEqual({ isLate: true, tagged: true })

    const closed = await createEvent({
      tag: 'closed-jam',
      name: 'Closed jam',
      startsAt: NOW - 3 * DAY_MS,
      endsAt: NOW - 2 * DAY_MS,
      submissionDeadline: NOW - DAY_MS,
      lateSubmissions: 'block',
    })
    await expect(
      as(t, 'early').mutation(api.events.submit, {
        eventId: closed._id,
        projectId,
      }),
    ).rejects.toThrow(/closed/)
  })

  it('deletes events nobody outside the organizers submitted to', async () => {
    const empty = await createEvent({ tag: 'empty-jam', name: 'Empty jam' })
    const self = await createEvent({ tag: 'self-jam', name: 'Self jam' })
    const used = await createEvent({ tag: 'used-jam', name: 'Used jam' })
    const orgProject = await t.run(async (ctx) =>
      (await ctx.db.query('projects').collect()).find(
        (project) => project.ownerId === organizer,
      ),
    )
    const { projectId } = await builder('maker')
    await builder('watcher')
    await as(t, 'watcher').mutation(api.events.join, { eventId: empty._id })
    // The organizer submitting their own project does not keep the event.
    await as(t, 'org').mutation(api.events.submit, {
      eventId: self._id,
      projectId: orgProject!._id,
    })
    await as(t, 'maker').mutation(api.events.submit, {
      eventId: used._id,
      projectId,
    })

    // A day short of the grace period: all stay.
    vi.setSystemTime(empty.submissionDeadline + EMPTY_EVENT_GRACE_MS - DAY_MS)
    expect(await t.mutation(internal.events.purgeInactive, {})).toEqual({
      deleted: 0,
      retained: 0,
    })

    vi.setSystemTime(empty.submissionDeadline + EMPTY_EVENT_GRACE_MS + DAY_MS)
    expect(await t.mutation(internal.events.purgeInactive, {})).toEqual({
      deleted: 2,
      retained: 1,
    })
    expect(await t.query(api.events.getBySlug, { slug: empty.slug })).toBe(null)
    expect(await t.query(api.events.getBySlug, { slug: self.slug })).toBe(null)
    expect(
      await t.query(api.events.getBySlug, { slug: used.slug }),
    ).toMatchObject({ submissionCount: 1 })
    const leftovers = await t.run(async (ctx) => [
      ...(await ctx.db.query('event_organizers').collect()),
      ...(await ctx.db.query('event_participants').collect()),
      ...(await ctx.db.query('event_submissions').collect()),
    ])
    expect(leftovers.every((row) => row.eventId === used._id)).toBe(true)

    // Retained events are skipped until something could change that.
    expect(await t.mutation(internal.events.purgeInactive, {})).toEqual({
      deleted: 0,
      retained: 0,
    })
  })

  it('rechecks a retained event when its outside submitter leaves', async () => {
    const event = await createEvent()
    const maker = await builder('maker')
    await as(t, 'maker').mutation(api.events.submit, {
      eventId: event._id,
      projectId: maker.projectId,
    })
    const submission = await t.run((ctx) =>
      ctx.db.query('event_submissions').first(),
    )
    vi.setSystemTime(event.submissionDeadline + EMPTY_EVENT_GRACE_MS + DAY_MS)
    expect(await t.mutation(internal.events.purgeInactive, {})).toEqual({
      deleted: 0,
      retained: 1,
    })

    // Making the only outside submitter an organizer takes the reason away.
    await as(t, 'org').mutation(api.events.addOrganizer, {
      eventId: event._id,
      username: 'maker',
    })
    expect(await t.mutation(internal.events.purgeInactive, {})).toEqual({
      deleted: 1,
      retained: 0,
    })
    expect(await t.run((ctx) => ctx.db.get(submission!._id))).toBe(null)
  })

  it('links a project to the events it was submitted to', async () => {
    const event = await createEvent({ name: 'Build weekend' })
    const { projectId } = await builder('maker')
    expect(await t.query(api.events.forProject, { projectId })).toEqual([])
    await as(t, 'maker').mutation(api.events.submit, {
      eventId: event._id,
      projectId,
    })
    expect(await t.query(api.events.forProject, { projectId })).toMatchObject([
      { slug: event.slug, name: 'Build weekend', tag: event.tag },
    ])
    const [card] = (
      await t.query(api.events.listSubmissions, {
        eventId: event._id,
        paginationOpts: PAGE,
      })
    ).page
    expect(card?.project.event).toEqual({
      slug: event.slug,
      name: 'Build weekend',
    })

    await as(t, 'org').mutation(api.events.remove, { eventId: event._id })
    expect(await t.query(api.events.forProject, { projectId })).toEqual([])
  })

  it('shows only listed events on their tag page', async () => {
    const event = await createEvent()
    expect(
      (await t.query(api.tags.summary, { tag: event.tag }))?.events ?? [],
    ).toEqual([])

    for (const name of ['b1', 'b2', 'b3']) {
      const { projectId } = await builder(name)
      await as(t, name).mutation(api.events.submit, {
        eventId: event._id,
        projectId,
      })
    }
    expect(
      (await t.query(api.tags.summary, { tag: event.tag }))?.events,
    ).toMatchObject([{ slug: event.slug }])
  })

  it('keeps a moved start inside the creation window on edit', async () => {
    const event = await createEvent()
    const edit = (overrides: Record<string, unknown>) =>
      as(t, 'org').mutation(api.events.update, {
        eventId: event._id,
        ...eventArgs(overrides),
      })
    const later = NOW + 400 * DAY_MS
    await expect(
      edit({
        startsAt: later,
        endsAt: later + DAY_MS,
        submissionDeadline: later + 2 * DAY_MS,
      }),
    ).rejects.toThrow(/year ahead/)
    const earlier = NOW - 90 * DAY_MS
    await expect(
      edit({
        startsAt: earlier,
        endsAt: earlier + DAY_MS,
        submissionDeadline: earlier + 2 * DAY_MS,
      }),
    ).rejects.toThrow(/too long ago/)

    // Long after it ran, an unchanged start still saves.
    vi.setSystemTime(NOW + 60 * DAY_MS)
    await edit({ description: 'Thanks for coming.' })
  })

  it('drops a purged project from event galleries and recounts', async () => {
    const event = await createEvent()
    const { userId, projectId } = await builder('gone')
    await as(t, 'gone').mutation(api.events.submit, {
      eventId: event._id,
      projectId,
    })
    await purgeFixtureAccount(t, userId)
    expect(
      await t.query(api.events.getBySlug, { slug: event.slug }),
    ).toMatchObject({ submissionCount: 0, submitterCount: 0 })
    expect(
      await t.run((ctx) => ctx.db.query('event_submissions').collect()),
    ).toEqual([])
  })

  it('erases a purged builder from events and retires orphaned events', async () => {
    const event = await createEvent()
    const { projectId } = await builder('leaver')
    await as(t, 'leaver').mutation(api.events.submit, {
      eventId: event._id,
      projectId,
    })

    await purgeFixtureAccount(
      t,
      (await t.run((ctx) =>
        ctx.db
          .query('users')
          .withIndex('by_github_username', (q) =>
            q.eq('github.username', 'leaver'),
          )
          .unique(),
      ))!._id,
    )
    expect(
      await t.query(api.events.getBySlug, { slug: event.slug }),
    ).toMatchObject({ submissionCount: 0, participantCount: 0 })

    await purgeFixtureAccount(t, organizer)
    expect(await t.query(api.events.getBySlug, { slug: event.slug })).toBe(null)
  })
})
