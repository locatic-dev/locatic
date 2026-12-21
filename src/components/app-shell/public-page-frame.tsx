import type { ReactNode } from 'react'
import { MemberShell } from '@/components/app-shell/member-shell'
import { VisitorCityFrame } from '@/features/city/visitor-city-frame'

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
