import type { QueryClient } from '@tanstack/react-query'
import { redirect } from '@tanstack/react-router'
import type { ViewerBootstrapPayload } from '@/features/contracts'
import { getAccountRecoveryState } from '@/features/viewer/lifecycle'
import { viewerQueryOptions } from '@/features/viewer/queries'
import { toSafeRelativeUrl } from '@/lib/safe-redirect'

export async function guardPublicMemberRoute({
  context,
  location,
}: {
  context: {
    auth: { isAuthenticated: boolean }
    queryClient: QueryClient
  }
  location: { href: string }
}) {
  if (!context.auth.isAuthenticated) {
    return
  }

  const bootstrap = (await context.queryClient.ensureQueryData(
    viewerQueryOptions(),
  )) as ViewerBootstrapPayload

  if (getAccountRecoveryState(bootstrap)) {
    throw redirect({
      to: '/sign-in/$',
      search: { redirect: toSafeRelativeUrl(location.href) ?? undefined },
    })
  }

  if (bootstrap.needsOnboarding) {
    throw redirect({
      to: '/onboarding',
      search: { redirect: toSafeRelativeUrl(location.href) ?? undefined },
    })
  }
}
