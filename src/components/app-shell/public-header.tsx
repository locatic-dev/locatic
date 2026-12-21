import {
  Link,
  rootRouteId,
  useRouteContext,
  useRouterState,
} from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Logo } from '@/components/ui/logo'
import { getFreshExploreSearch } from '@/features/explore/state'
import { useHydrationSafeHref } from '@/lib/return-href'
import { toSafeRelativeUrl } from '@/lib/safe-redirect'

/**
 * Where sign-in and sign-up return to: the page the visitor is on.
 * The landing page passes none, so the usual fallbacks apply (Home for
 * members, onboarding then Explore for new accounts).
 */
export function getPublicAuthRedirect(pathname: string, href: string) {
  if (pathname === '/') return undefined
  return toSafeRelativeUrl(href) ?? undefined
}

// Top bar shared by public pages (landing, legal, public Explore). Entrance
// runs on CSS (`lx-hero-up`) — above-the-fold chrome must never wait on
// hydration to become visible.
export function PublicHeader({
  navStart,
  navAfterExplore,
}: {
  navStart?: ReactNode
  /** Rendered right after the explore link, before the account actions. */
  navAfterExplore?: ReactNode
}) {
  // Root route context through the router, so this shared component never
  // imports the root route module.
  const isAuthenticated = useRouteContext({
    from: rootRouteId,
    select: (context) => context.auth.isAuthenticated,
  })
  const location = useRouterState({ select: (state) => state.location })
  const redirect = getPublicAuthRedirect(
    location.pathname,
    useHydrationSafeHref(location.href),
  )
  const onExplore = location.pathname.startsWith('/explore')
  const onLanding = location.pathname === '/'

  return (
    <header className="lx-hero-up relative z-2 flex min-h-14 flex-wrap items-center justify-between gap-3 border-b sm:gap-4 border-line px-(--lx-gutter) py-3 sm:min-h-16 sm:py-4 [--hero-step:0]">
      <Link to="/" className="flex items-center gap-2.5 text-text no-underline">
        <Logo size={32} />
        <span className="text-title font-semibold">locatic</span>
      </Link>
      <nav
        aria-label="Site"
        // Tighter on phones so logo + explore + sign in + sign up fit one row.
        className="flex flex-wrap items-center gap-1 font-mono text-label text-text-muted sm:gap-2"
      >
        {navStart}
        {isAuthenticated ? (
          <Button asChild variant="secondary" size="touch">
            <Link to="/home">home</Link>
          </Button>
        ) : (
          <>
            {/* Explore is public: visitors can look before they sign in. */}
            {!onExplore && (
              // On phones the landing keeps one row (its hero links to
              // Explore); every other public page keeps the link.
              <Button
                asChild
                variant="ghost"
                size="touch"
                className={onLanding ? 'max-sm:hidden' : 'max-sm:px-2.5'}
              >
                <Link to="/explore" search={getFreshExploreSearch()}>
                  explore
                </Link>
              </Button>
            )}
            {navAfterExplore}
            <Button asChild variant="secondary" size="touch">
              <Link to="/sign-in/$" search={{ redirect }}>
                sign in
              </Link>
            </Button>
            <Button asChild variant="primary" size="touch">
              <Link to="/sign-up/$" search={{ redirect }}>
                sign up
              </Link>
            </Button>
          </>
        )}
      </nav>
    </header>
  )
}
