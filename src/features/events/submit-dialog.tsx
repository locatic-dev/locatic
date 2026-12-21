import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useMutation } from 'convex/react'
import { useId, useState } from 'react'
import { toast } from 'sonner'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { getActionErrorMessage } from '@/lib/action-error'
import { Loader2 } from '@/lib/icons'
import { cn } from '@/lib/utils'
import { submittableProjectsQueryOptions } from './queries'

/**
 * Picks one of the viewer's visible projects and submits it. The server
 * records the submission time (and, shortly after, the commit it pointed
 * at), so this dialog only chooses what to submit.
 */
export function SubmitProjectDialog({
  eventId,
  tag,
  isLate,
  open,
  onOpenChange,
}: {
  eventId: Id<'events'>
  tag: string
  isLate: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const submit = useMutation(api.events.submit)
  const projects = useQuery({
    ...submittableProjectsQueryOptions(open ? eventId : null),
  })
  const [selected, setSelected] = useState<Id<'projects'> | null>(null)
  const [addTag, setAddTag] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const groupId = useId()
  const tagSwitchId = useId()
  const available = (projects.data ?? []).filter(
    (project) => !project.alreadySubmitted,
  )

  async function handleSubmit() {
    if (!selected) return
    setPending(true)
    setError(null)
    try {
      const result = await submit({ eventId, projectId: selected, addTag })
      toast.success(
        result.isLate ? 'submitted (marked late)' : 'project submitted',
      )
      // An older backend omits `tagged`; only a definite false is news.
      if (addTag && result.tagged === false) {
        toast.warning(
          `#${tag} was not added: the project already has 20 tags. remove one from the project page to add it.`,
        )
      }
      setSelected(null)
      onOpenChange(false)
    } catch (submitError) {
      setError(getActionErrorMessage(submitError))
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>submit a project</DialogTitle>
          <DialogDescription>
            the submission time is recorded with the repository&apos;s latest
            commit.
            {isLate
              ? ' the deadline has passed, so it will be marked late.'
              : ''}
          </DialogDescription>
        </DialogHeader>

        {projects.isPending ? (
          <p className="m-0 font-mono text-meta text-text-muted">
            loading your projects…
          </p>
        ) : available.length === 0 ? (
          <p className="m-0 text-body text-text-muted">
            no projects left to submit.{' '}
            <Link
              to="/profile"
              search={{ tab: 'projects' }}
              className="text-text underline"
            >
              import a repository
            </Link>{' '}
            first, then come back.
          </p>
        ) : (
          <fieldset className="m-0 flex max-h-72 min-w-0 flex-col gap-1 overflow-y-auto border-0 p-0">
            <legend className="sr-only">your projects</legend>
            {available.map((project) => {
              const inputId = `${groupId}-${String(project.projectId)}`
              const checked = selected === project.projectId
              return (
                <label
                  key={String(project.projectId)}
                  htmlFor={inputId}
                  className={cn(
                    'flex cursor-pointer items-start gap-3 rounded-control border px-3 py-2',
                    checked ? 'border-brand bg-selected' : 'border-line',
                  )}
                >
                  <input
                    id={inputId}
                    type="radio"
                    name={groupId}
                    className="mt-1 accent-brand"
                    checked={checked}
                    onChange={() => setSelected(project.projectId)}
                  />
                  <span className="flex min-w-0 flex-col">
                    <span className="font-mono text-label text-text wrap-anywhere">
                      {project.fullName}
                    </span>
                    {project.description && (
                      <span className="line-clamp-2 text-meta text-text-muted">
                        {project.description}
                      </span>
                    )}
                  </span>
                </label>
              )
            })}
          </fieldset>
        )}

        <div className="flex items-center justify-between gap-3">
          <label htmlFor={tagSwitchId} className="flex min-w-0 flex-col">
            <span className="text-body text-text">
              add <span className="font-mono">#{tag}</span> to its tags
            </span>
            <span className="text-meta text-text-muted">
              its other tags stay. add more anytime from the project page.
            </span>
          </label>
          <Switch
            id={tagSwitchId}
            checked={addTag}
            onCheckedChange={setAddTag}
          />
        </div>

        {error && (
          <p role="alert" className="m-0 font-mono text-label text-danger">
            {error}
          </p>
        )}

        <DialogFooter>
          <Button
            size="touch"
            disabled={pending}
            onClick={() => onOpenChange(false)}
          >
            cancel
          </Button>
          <Button
            variant="primary"
            size="touch"
            disabled={!selected || pending}
            onClick={() => void handleSubmit()}
          >
            {pending && (
              <Loader2 size={14} className="animate-spin" aria-hidden />
            )}
            {pending ? 'submitting' : 'submit'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
