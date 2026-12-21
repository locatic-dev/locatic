import { createFileRoute } from '@tanstack/react-router'
import { ConvexHttpClient } from 'convex/browser'
import { api } from '../../convex/_generated/api'
import { isProfileContributionsPublic } from '@/features/profile/state'
import { isLive } from '@/lib/builder-activity'
import {
  buildProfileCardData,
  normalizeCardFormat,
  normalizeCardTheme,
  renderProfileCardSvg,
} from '@/lib/profile-card'

function parseBooleanFlag(value: string | null, fallback: boolean): boolean {
  if (value === '0' || value === 'false') return false
  if (value === '1' || value === 'true') return true
  return fallback
}

/**
 * `/api/card/u/$username`: live builder card SVG for a public profile,
 * used in GitHub READMEs, Notion, and portfolio embeds. Private or missing
 * profiles return 404.
 */
export const Route = createFileRoute('/api/card/u/$username')({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const client = new ConvexHttpClient(import.meta.env.VITE_CONVEX_URL)
        const overview = await client.query(api.users.publicProfileOverview, {
          username: params.username,
        })

        if (!overview) {
          return new Response('Profile not found', {
            status: 404,
            headers: {
              'Content-Type': 'text/plain; charset=utf-8',
              'Cache-Control': 'no-store',
            },
          })
        }

        const url = new URL(request.url)
        const theme = normalizeCardTheme(url.searchParams.get('theme'))
        const format = normalizeCardFormat(url.searchParams.get('format'))
        const showCity = parseBooleanFlag(url.searchParams.get('city'), true)
        const showHeatmap = parseBooleanFlag(
          url.searchParams.get('heatmap'),
          true,
        )
        const showRepos = parseBooleanFlag(url.searchParams.get('repos'), true)
        const showLinks = parseBooleanFlag(url.searchParams.get('links'), true)

        const latestActivityAt =
          overview.pinnedProjects[0]?.latestUpdate?.at ??
          overview.recentProjects[0]?.latestUpdate?.at ??
          null

        const data = buildProfileCardData({
          bio: overview.profile.bio,
          buildStatus: overview.profile.buildStatus,
          contributions: isProfileContributionsPublic(overview.privacy)
            ? overview.githubContributions
            : null,
          displayName: overview.profile.displayName,
          githubUsername: overview.githubUsername,
          isLive: isLive(latestActivityAt, Date.now()),
          location: overview.profile.location,
          pinnedProjects: overview.pinnedProjects,
          projectsCount: overview.stats.projectsCount,
          recentProjects: overview.recentProjects,
          socialLinks: overview.profile.socialLinks,
        })

        const svg = renderProfileCardSvg(data, {
          theme,
          format,
          showCity,
          showHeatmap,
          showRepos,
          showLinks,
        })

        return new Response(svg, {
          headers: {
            'Content-Type': 'image/svg+xml; charset=utf-8',
            // Short-lived: privacy changes (hiding a city or links) must
            // reach embeds quickly.
            'Cache-Control': 'public, max-age=60, s-maxage=60, must-revalidate',
            'Content-Security-Policy': "default-src 'none'",
            'X-Content-Type-Options': 'nosniff',
          },
        })
      },
    },
  },
})
