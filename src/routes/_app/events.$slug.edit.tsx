import { useQuery } from '@tanstack/react-query'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useMutation } from 'convex/react'
import { useState } from 'react'
import { toast } from 'sonner'
import { api } from '../../../convex/_generated/api'
import { PageHeader } from '@/components/app-shell/page-header'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import {
  EventForm,
  toEventMutationArgs,
  type EventFormValues,
} from '@/features/events/event-form'
import type { EventPagePayload } from '@/features/events/event-page'
import { eventBySlugQueryOptions } from '@/features/events/queries'
import { getActionErrorMessage } from '@/lib/action-error'
import { seo } from '@/lib/seo'

export const Route = createFileRoute('/_app/events/$slug/edit')({
  head: () => seo({ title: 'edit event', noindex: true }),
  component: EditEventPage,
})

function OrganizerManager({
  eventId,
  organizers,
}: {
  eventId: EventPagePayload['_id']
  organizers: EventPagePayload['organizers']
}) {
  const addOrganizer = useMutation(api.events.addOrganizer)
  const removeOrganizer = useMutation(api.events.removeOrganizer)
  const [username, setUsername] = useState('')

  return (
    <section
      aria-labelledby="edit-organizers"
      className="flex flex-col gap-3 border-t border-line pt-6"
    >
      <h2 id="edit-organizers" className="m-0 text-title text-text">
        organizers
      </h2>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {organizers.map((person) => (
          <li
            key={String(person.userId)}
            className="flex items-center justify-between gap-3"
          >
            <span className="text-body text-text">
              {person.displayName}{' '}
              <span className="font-mono text-meta text-text-muted">
                @{person.username}
              </span>
            </span>
            {organizers.length > 1 && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  void removeOrganizer({
                    eventId,
                    userId: person.userId,
                  }).catch((error: unknown) =>
                    toast.error(getActionErrorMessage(error)),
                  )
                }
              >
                remove
              </Button>
            )}
          </li>
        ))}
      </ul>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          void addOrganizer({ eventId, username })
            .then(() => {
              setUsername('')
              toast.success('organizer added')
            })
            .catch((error: unknown) =>
              toast.error(getActionErrorMessage(error)),
            )
        }}
      >
        <Input
          aria-label="github username of a co-organizer"
          placeholder="@github-username"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
        />
        <Button type="submit" size="touch" disabled={!username.trim()}>
          add
        </Button>
      </form>
    </section>
  )
}

function useEventForEdit(slug: string) {
  return useQuery(eventBySlugQueryOptions(slug))
}

function EditEventPage() {
  const { slug } = Route.useParams()
  const navigate = useNavigate()
  const { data: event, isPending } = useEventForEdit(slug)
  const update = useMutation(api.events.update)
  const remove = useMutation(api.events.remove)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  if (isPending) {
    return null
  }
  if (!event || !event.viewer?.isOrganizer) {
    return (
      <EmptyState
        title="you can't edit this event"
        description="only its organizers can change it."
      />
    )
  }
  const eventId = event._id

  async function handleSubmit(values: EventFormValues) {
    setPending(true)
    setError(null)
    try {
      await update({ eventId, ...toEventMutationArgs(values) })
      toast.success('event saved')
      await navigate({ to: '/e/$slug', params: { slug } })
    } catch (updateError) {
      setError(getActionErrorMessage(updateError))
      setPending(false)
    }
  }

  return (
    <div className="lx-page-shell">
      <PageHeader title="edit event" subtitle={event.name} />
      <div className="lx-page-scroll flex-1">
        <div className="lx-page-width-feed flex flex-col gap-6">
          <EventForm
            eventId={eventId}
            initialValues={{
              name: event.name,
              description: event.description,
              tag: event.tag,
              kind: event.kind,
              mode: event.mode,
              cityId: event.cityId,
              cityName: event.cityName,
              startsAt: event.startsAt,
              endsAt: event.endsAt,
              submissionDeadline: event.submissionDeadline,
              lateSubmissions: event.lateSubmissions,
              links: event.links.map((link) => ({
                url: link.url,
                title: link.title,
              })),
            }}
            tagLocked={event.submissionCount > 0}
            submitLabel="save"
            pendingLabel="saving"
            pending={pending}
            error={error}
            onSubmit={(values) => void handleSubmit(values)}
            footer={
              <Button asChild variant="ghost" size="touch">
                <Link to="/e/$slug" params={{ slug }}>
                  cancel
                </Link>
              </Button>
            }
          />
          <OrganizerManager eventId={eventId} organizers={event.organizers} />
          <section className="flex flex-col gap-3 border-t border-line pt-6">
            <h2 className="m-0 text-title text-text">delete event</h2>
            <p className="m-0 text-body text-text-muted">
              the page and gallery go away. submitted projects stay on their
              owners&apos; profiles and keep their tags.
            </p>
            <div className="lx-stack-actions">
              {confirmDelete ? (
                <>
                  <Button
                    variant="danger"
                    size="touch"
                    onClick={() =>
                      void remove({ eventId })
                        .then(() => navigate({ to: '/events' }))
                        .catch((removeError: unknown) =>
                          toast.error(getActionErrorMessage(removeError)),
                        )
                    }
                  >
                    delete for good
                  </Button>
                  <Button size="touch" onClick={() => setConfirmDelete(false)}>
                    keep it
                  </Button>
                </>
              ) : (
                <Button size="touch" onClick={() => setConfirmDelete(true)}>
                  delete event
                </Button>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
