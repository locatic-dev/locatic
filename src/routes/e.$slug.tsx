import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, notFound } from '@tanstack/react-router'
import { PublicPageFrame } from '@/components/app-shell/public-page-frame'
import {
  FeedRoutePending,
  ROUTE_PENDING_MIN_MS,
  ROUTE_PENDING_MS,
} from '@/components/app-shell/route-pending'
import { EmptyState } from '@/components/ui/empty-state'
import { EventPageView } from '@/features/events/event-page'
import { eventBySlugQueryOptions } from '@/features/events/queries'
import { formatEventDates } from '@/features/events/format'
import { guardPublicMemberRoute } from '@/lib/public-route-guard'
import { notFoundSeo, seo, truncateDescription } from '@/lib/seo'

type EventSearch = { submit?: boolean }

/**
 * Public event page (`/e/<slug>`): details, links out to Luma/Devpost,
 * organizers, builders and the project gallery. `?submit=1` opens the
 * submit dialog, so "sign in to submit" lands back on it.
 */
export const Route = createFileRoute('/e/$slug')({
  validateSearch: (search: Record<string, unknown>): EventSearch =>
    search.submit === 1 || search.submit === '1' || search.submit === true
      ? { submit: true }
      : {},
  beforeLoad: guardPublicMemberRoute,
  loader: async ({ context, params }) => {
    const event = await context.queryClient.ensureQueryData(
      eventBySlugQueryOptions(params.slug),
    )
    if (!event) {
      throw notFound()
    }
    return {
      slug: event.slug,
      name: event.name,
      description: event.description,
      tag: event.tag,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
      isListed: event.isListed,
      submissionCount: event.submissionCount,
    }
  },
  head: ({ match, loaderData }) =>
    match.status === 'notFound'
      ? notFoundSeo()
      : loaderData
        ? seo({
            title: `${loaderData.name} · project gallery`,
            description: truncateDescription(
              loaderData.description ||
                `${loaderData.name} (${formatEventDates(loaderData.startsAt, loaderData.endsAt)}): ${loaderData.submissionCount} projects tagged #${loaderData.tag} on Locatic.`,
            ),
            path: `/e/${loaderData.slug}`,
            noindex: !loaderData.isListed,
          })
        : {},
  pendingComponent: FeedRoutePending,
  pendingMs: ROUTE_PENDING_MS,
  pendingMinMs: ROUTE_PENDING_MIN_MS,
  notFoundComponent: EventNotFound,
  component: EventRoute,
})

function EventRoute() {
  const { slug } = Route.useParams()
  const { submit } = Route.useSearch()
  const { auth } = Route.useRouteContext()
  const { data: event } = useSuspenseQuery(eventBySlugQueryOptions(slug))

  return (
    <PublicPageFrame isAuthenticated={auth.isAuthenticated}>
      {event ? (
        <EventPageView event={event} initialSubmitOpen={submit === true} />
      ) : (
        <EventMissing />
      )}
    </PublicPageFrame>
  )
}

function EventMissing() {
  return (
    <EmptyState
      title="event not found"
      description="it may have been removed by its organizers, or hidden after reports."
    />
  )
}

function EventNotFound() {
  const { auth } = Route.useRouteContext()
  return (
    <PublicPageFrame isAuthenticated={auth.isAuthenticated}>
      <EventMissing />
    </PublicPageFrame>
  )
}
