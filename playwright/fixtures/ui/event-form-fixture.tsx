import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import {
  EventForm,
  getDefaultEventFormValues,
  type EventFormValues,
} from '@/features/events/event-form'

// Remote lookups (tag availability, city search) answer empty from memory.
const queryClient = new QueryClient({
  defaultOptions: { queries: { queryFn: async () => null, retry: false } },
})

const fixedNow = new Date('2026-12-21T09:00:00').getTime()

// Production event form with an in-memory submit. No backend or auth.
export function EventFormFixture() {
  const [submitted, setSubmitted] = useState<EventFormValues | null>(null)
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
