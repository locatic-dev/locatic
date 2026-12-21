import { useQuery } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useMutation } from 'convex/react'
import { useState } from 'react'
import { api } from '../../../convex/_generated/api'
import { PageHeader } from '@/components/app-shell/page-header'
import {
  EventForm,
  getDefaultEventFormValues,
  toEventMutationArgs,
  type EventFormValues,
} from '@/features/events/event-form'
import {
  CoOrganizerField,
  MAX_EVENT_ORGANIZERS,
  type OrganizerCandidate,
} from '@/features/events/organizer-picker'
import type { ViewerBootstrapPayload } from '@/features/contracts'
import { viewerQueryOptions } from '@/features/viewer/queries'
import { getActionErrorMessage } from '@/lib/action-error'
import { seo } from '@/lib/seo'

export const Route = createFileRoute('/_app/events/new')({
  head: () => seo({ title: 'new event', noindex: true }),
  component: NewEventPage,
})

function NewEventPage() {
  const navigate = useNavigate()
  const create = useMutation(api.events.create)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [initialValues] = useState(() => getDefaultEventFormValues())
  const [coOrganizers, setCoOrganizers] = useState<OrganizerCandidate[]>([])
  const { data: bootstrap } = useQuery(viewerQueryOptions())
  const creatorUsername = (bootstrap as ViewerBootstrapPayload | undefined)
    ?.viewer?.github.username

  async function handleSubmit(values: EventFormValues) {
    setPending(true)
    setError(null)
    try {
      const { slug } = await create({
        ...toEventMutationArgs(values),
        coOrganizerUsernames: coOrganizers.map((person) => person.username),
      })
      // Straight to the new event; back skips the filled-in form.
      await navigate({ to: '/e/$slug', params: { slug }, replace: true })
    } catch (createError) {
      setError(getActionErrorMessage(createError))
      setPending(false)
    }
  }

  return (
    <div className="lx-page-shell">
      <PageHeader
        title="new event"
        subtitle="a gallery for what builders make at your event"
      />
      <div className="lx-page-scroll flex-1">
        <div className="lx-page-width-feed flex flex-col gap-4">
          <p className="m-0 text-body text-text-muted">
            new events are unlisted: anyone with the link can open and submit to
            them. they show up in events once a few builders submit or join. you
            can start up to three events a week.
          </p>
          <EventForm
            initialValues={initialValues}
            submitLabel="create event"
            pendingLabel="creating"
            pending={pending}
            error={error}
            onSubmit={(values) => void handleSubmit(values)}
            organizers={
              <CoOrganizerField
                id="event-co-organizers"
                value={coOrganizers}
                max={MAX_EVENT_ORGANIZERS - 1}
                creatorUsername={creatorUsername}
                onChange={setCoOrganizers}
              />
            }
          />
        </div>
      </div>
    </div>
  )
}
