import { convexQuery } from '@convex-dev/react-query'

import type { Id } from '../../../convex/_generated/dataModel'
import { api } from '../../../convex/_generated/api'

export const EVENT_GALLERY_PAGE_SIZE = 12

export const eventBySlugQueryOptions = (slug: string) =>
  convexQuery(api.events.getBySlug, { slug })

export const eventListQueryOptions = (
  filter: 'now' | 'upcoming' | 'past',
  limit = 20,
) => convexQuery(api.events.list, { filter, limit })

export const eventRailQueryOptions = () => convexQuery(api.events.rail, {})

export const projectEventsQueryOptions = (projectId: Id<'projects'>) =>
  convexQuery(api.events.forProject, { projectId })

export const myEventsQueryOptions = () => convexQuery(api.events.mine, {})

export const eventParticipantsQueryOptions = (eventId: Id<'events'>) =>
  convexQuery(api.events.listParticipants, { eventId, limit: 24 })

export const submittableProjectsQueryOptions = (eventId: Id<'events'> | null) =>
  convexQuery(api.events.mySubmittableProjects, eventId ? { eventId } : 'skip')

export const tagAvailabilityQueryOptions = (
  tag: string,
  exceptEventId?: Id<'events'>,
) =>
  convexQuery(
    api.events.tagAvailability,
    tag ? { tag, ...(exceptEventId ? { exceptEventId } : {}) } : 'skip',
  )
