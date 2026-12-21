import { createFileRoute } from '@tanstack/react-router'
import { usePaginatedQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { PageHeader } from '@/components/app-shell/page-header'
import { Button } from '@/components/ui/button'
import { cardSheetClass } from '@/components/ui/card-sheet'
import { EmptyState } from '@/components/ui/empty-state'
import { ProjectCard } from '@/components/ui/project-card'
import { Skeleton } from '@/components/ui/skeleton'
import { getFreshExploreSearch } from '@/features/explore/state'
import { toProjectCardData } from '@/features/project-card-preview'
import {
  SAVED_PAGE_SIZE,
  useProjectSaveToggle,
} from '@/features/projects/saves'
import { Bookmark } from '@/lib/icons'
import { seo } from '@/lib/seo'

export const Route = createFileRoute('/_app/saved')({
  head: () => seo({ title: 'saved', noindex: true }),
  component: SavedPage,
})

/**
 * Mirrors `ProjectCard` `variant="row"` inside `cardSheetClass`: author line,
 * title, two description lines, the metadata strip and the action row, so
 * the first page lands where the skeleton was.
 */
function SavedProjectRowSkeleton() {
  return (
    <div className="@container flex flex-col gap-3 bg-surface px-5 py-4">
      <div className="flex flex-col gap-1.5">
        <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1">
          <div className="flex items-center gap-2.5 pointer-coarse:min-h-11">
            <Skeleton className="size-8 shrink-0 rounded-full" />
            <Skeleton className="h-3 w-24" />
          </div>
          <div className="flex h-lh items-center text-eyebrow @max-xl:-mt-2 @max-xl:basis-full @max-xl:pl-10.5">
            <Skeleton className="h-2.5 w-20" />
          </div>
        </div>
        <div className="flex h-lh items-center text-title">
          <Skeleton className="h-4 w-3/5" />
        </div>
        <div className="flex h-lh items-center text-body">
          <Skeleton className="h-3 w-full" />
        </div>
        <div className="flex h-lh items-center text-body">
          <Skeleton className="h-3 w-3/4" />
        </div>
      </div>
      <div className="flex h-lh items-center font-mono text-label">
        <Skeleton className="h-2.5 w-48" />
      </div>
      <div className="flex items-center justify-between gap-2">
        <Skeleton className="h-7 w-24 rounded-full pointer-coarse:h-11" />
        <Skeleton className="h-7 w-28 rounded-control pointer-coarse:h-11" />
      </div>
    </div>
  )
}

/** The viewer's private saved projects, most recently saved first. */
function SavedPage() {
  const navigate = Route.useNavigate()
  const saved = usePaginatedQuery(
    api.projects.listSaved,
    {},
    { initialNumItems: SAVED_PAGE_SIZE },
  )
  const saveToggle = useProjectSaveToggle()
  const entries = saved.results

  return (
    <div className="lx-page-shell">
      <PageHeader title="saved" subtitle="only you can see this list" />

      <div className="lx-page-scroll flex-1">
        <div className="lx-page-width-feed flex flex-col gap-2">
          {saved.status === 'LoadingFirstPage' && (
            <div role="status">
              <span className="sr-only">loading saved projects</span>
              <div aria-hidden="true" className={cardSheetClass}>
                {Array.from({ length: 3 }, (_, index) => (
                  <SavedProjectRowSkeleton key={index} />
                ))}
              </div>
            </div>
          )}

          {saved.status === 'Exhausted' && entries.length === 0 && (
            <EmptyState
              icon={<Bookmark size={32} strokeWidth={1.2} />}
              title="nothing saved yet"
              description="use save on any project to keep it here."
              action={{
                label: 'browse explore',
                onClick: () =>
                  void navigate({
                    to: '/explore',
                    search: getFreshExploreSearch(),
                  }),
              }}
            />
          )}

          {entries.length > 0 && (
            <div className={cardSheetClass}>
              {entries.map((entry) => {
                const { project } = entry
                return (
                  <ProjectCard
                    key={String(project.projectId)}
                    variant="row"
                    project={toProjectCardData(project)}
                    authorLink={{ username: project.authorHandle }}
                    projectLink={{ owner: project.owner, repo: project.repo }}
                    saved
                    savePending={saveToggle.isPending(project.projectId)}
                    onToggleSave={() =>
                      void saveToggle.toggle({
                        projectId: project.projectId,
                        projectName: project.fullName,
                        saved: true,
                      })
                    }
                  />
                )
              })}
            </div>
          )}

          {(saved.status === 'CanLoadMore' ||
            saved.status === 'LoadingMore') && (
            <div className="py-5 text-center">
              <Button
                size="meta"
                onClick={() => saved.loadMore(SAVED_PAGE_SIZE)}
                disabled={saved.status === 'LoadingMore'}
              >
                {saved.status === 'LoadingMore' ? 'loading…' : 'load more'}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
