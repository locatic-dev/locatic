import { createFileRoute } from '@tanstack/react-router'
import { PublicPageFrame } from '@/components/app-shell/public-page-frame'
import { EventsListView } from '@/features/events/events-list'
import { eventListQueryOptions } from '@/features/events/queries'
import { guardPublicMemberRoute } from '@/lib/public-route-guard'
import { seo } from '@/lib/seo'

/** Public list of build events and their galleries. */
export const Route = createFileRoute('/events/')({
  beforeLoad: guardPublicMemberRoute,
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.prefetchQuery(eventListQueryOptions('now')),
      context.queryClient.prefetchQuery(eventListQueryOptions('upcoming')),
      context.queryClient.prefetchQuery(eventListQueryOptions('past')),
    ])
  },
  head: () =>
    seo({
      title: 'hackathons and build events',
      description:
        'Hackathons, build weekends and demo days on Locatic, with the projects builders shipped at each one.',
      path: '/events',
    }),
  component: EventsRoute,
})

function EventsRoute() {
  const { auth } = Route.useRouteContext()
  return (
    <PublicPageFrame isAuthenticated={auth.isAuthenticated}>
      <EventsListView isAuthenticated={auth.isAuthenticated} />
    </PublicPageFrame>
  )
}
