import type { ReactNode } from 'react'
import { MemberShell } from '@/components/app-shell/member-shell'
import { VisitorCityFrame } from '@/features/city/visitor-city-frame'

/**
 * Frame for public pages that members also use (tag and event pages):
 * visitors get the public header and footer, members the app shell.
 */
export function PublicPageFrame({
  isAuthenticated,
  children,
}: {
  isAuthenticated: boolean
  children: ReactNode
}) {
  const visitor = <VisitorCityFrame>{children}</VisitorCityFrame>
  if (!isAuthenticated) {
    return visitor
  }
  return (
    <MemberShell withoutViewer={visitor}>
      <div className="lx-page-scroll flex-1">{children}</div>
    </MemberShell>
  )
}
