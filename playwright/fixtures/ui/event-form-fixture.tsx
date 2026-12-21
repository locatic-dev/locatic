import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import {
  EventForm,
  getDefaultEventFormValues,
  type EventFormValues,
} from '@/features/events/event-form'
import {
  CoOrganizerField,
  MAX_EVENT_ORGANIZERS,
  type OrganizerCandidate,
} from '@/features/events/organizer-picker'

const builders = [
  { githubUsername: 'saketh', displayName: 'Saketh Ram' },
  { githubUsername: 'ada-l', displayName: 'Ada Lovelace' },
  { githubUsername: 'adamw', displayName: 'Adam Wathan' },
  { githubUsername: 'grace', displayName: 'Grace Hopper' },
]

// Builder search matches names and usernames from memory; other remote
// lookups (tag availability, city search) answer empty.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: async ({ queryKey }) => {
        if (!String(queryKey[1]).includes('searchBuilders')) return null
        const q = String((queryKey[2] as { q?: string }).q).toLowerCase()
        return builders.filter(
          (builder) =>
            builder.githubUsername.includes(q) ||
            builder.displayName.toLowerCase().includes(q),
        )
      },
      retry: false,
    },
  },
})

const fixedNow = new Date('2026-12-21T09:00:00').getTime()

// Production event form with an in-memory submit. No backend or auth.
export function EventFormFixture() {
  const [submitted, setSubmitted] = useState<EventFormValues | null>(null)
  const [coOrganizers, setCoOrganizers] = useState<OrganizerCandidate[]>([])
  return (
    <QueryClientProvider client={queryClient}>
      <main id="main-content" className="mx-auto max-w-3xl p-4 md:p-8">
        <h1 className="text-headline">new event</h1>
        <EventForm
          initialValues={{
            ...getDefaultEventFormValues(fixedNow),
            mode: 'in_person',
            cityId: null,
          }}
          submitLabel="create event"
          pendingLabel="creating"
          error={null}
          pending={false}
          onSubmit={setSubmitted}
          organizers={
            <CoOrganizerField
              id="event-co-organizers"
              value={coOrganizers}
              max={MAX_EVENT_ORGANIZERS - 1}
              creatorUsername="saketh"
              onChange={setCoOrganizers}
            />
          }
        />
        {submitted && (
          <pre aria-label="submitted values" className="text-meta">
            {JSON.stringify(submitted)}
          </pre>
        )}
      </main>
    </QueryClientProvider>
  )
}
