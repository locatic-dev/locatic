import { useQuery } from '@tanstack/react-query'
import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { PublicPageFrame } from '@/components/app-shell/public-page-frame'
import {
  FeedRoutePending,
  ROUTE_PENDING_MIN_MS,
  ROUTE_PENDING_MS,
} from '@/components/app-shell/route-pending'
import { tagSummaryQueryOptions } from '@/features/tags/queries'
import { isValidTag, normalizeTag } from '@/features/tags/tag'
import { TagPageView } from '@/features/tags/tag-page'
import { guardPublicMemberRoute } from '@/lib/public-route-guard'
import { seo } from '@/lib/seo'

/**
 * Public tag page (`/t/<tag>`): every builder's projects with the tag,
 * plus events that use it. Like a hashtag, it exists for any tag; spellings
 * redirect to the normalized one (`/t/HackX%202026` → `/t/hackx-2026`).
 */
export const Route = createFileRoute('/t/$tag')({
  beforeLoad: async ({ context, location, params }) => {
    const tag = normalizeTag(params.tag)
    // No project can carry it (empty, too long, digits only): a 404 instead
    // of an indexable empty page.
    if (!isValidTag(tag)) throw notFound()
    if (tag !== params.tag) {
      throw redirect({
        to: '/t/$tag',
        params: { tag },
        replace: true,
        statusCode: 301,
      })
    }
    await guardPublicMemberRoute({ context, location })
  },
  loader: async ({ context, params }) => {
    const summary = await context.queryClient.ensureQueryData(
      tagSummaryQueryOptions(params.tag),
    )
    return {
      tag: params.tag,
      projectCount: summary?.projectCount ?? 0,
    }
  },
  head: ({ loaderData }) =>
    loaderData
      ? seo({
          title: `#${loaderData.tag} projects`,
          description: `Projects tagged #${loaderData.tag} on Locatic: what builders shipped with this tag, and the events that use it.`,
          path: `/t/${loaderData.tag}`,
          thin: loaderData.projectCount < 3,
        })
      : {},
  pendingComponent: FeedRoutePending,
  pendingMs: ROUTE_PENDING_MS,
  pendingMinMs: ROUTE_PENDING_MIN_MS,
  component: TagRoute,
})

function TagRoute() {
  const { tag } = Route.useParams()
  const { auth } = Route.useRouteContext()
  const { data: summary } = useQuery(tagSummaryQueryOptions(tag))

  return (
    <PublicPageFrame isAuthenticated={auth.isAuthenticated}>
      <TagPageView tag={tag} summary={summary ?? null} />
    </PublicPageFrame>
  )
}
