import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type ReactNode,
} from 'react'
import type { Doc, Id } from '../../../convex/_generated/dataModel'
import { Button } from '@/components/ui/button'
import { CityCombobox } from '@/components/ui/city-combobox'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { citiesSearchQueryOptions } from '@/features/cities/queries'
import { normalizeTag } from '@/features/tags/tag'
import { useHydrated } from '@/lib/use-hydrated'
import { CalendarDays, Loader2, X } from '@/lib/icons'
import { cn } from '@/lib/utils'
import {
  EVENT_KIND_LABELS,
  EVENT_MODE_LABELS,
  fromDateTimeLocalValue,
  toDateTimeLocalValue,
  type EventKind,
  type EventMode,
} from './format'
import {
  EventHowItWorks,
  organizerGroups,
  HelpTip,
  lateRules,
  submissionRules,
  tagRules,
} from './how-it-works'
import { tagAvailabilityQueryOptions } from './queries'

const labelClass = 'mb-1.5 block font-mono text-label text-text-muted'
const hintClass = 'm-0 mt-1.5 text-meta text-text-muted'
const MAX_LINKS = 5
// Kind and where hold a word or two, so they size to their text.
const compactSelectWrapper = 'w-fit'
const compactSelect = 'h-9 w-auto pr-8 pl-2.5 pointer-coarse:h-11'
const DAY_MS = 24 * 60 * 60 * 1000

export type EventFormValues = {
  name: string
  description: string
  tag: string
  kind: EventKind
  mode: EventMode
  cityId: Id<'cities'> | null
  cityName: string | null
  startsAt: number
  endsAt: number
  submissionDeadline: number
  lateSubmissions: 'allow' | 'block'
  links: Array<{ url: string; title: string | null }>
}

export function getDefaultEventFormValues(now = Date.now()): EventFormValues {
  // Next Saturday 10:00 local, for a two-day build weekend.
  const start = new Date(now)
  start.setDate(start.getDate() + ((6 - start.getDay() + 7) % 7 || 7))
  start.setHours(10, 0, 0, 0)
  const startsAt = start.getTime()
  return {
    name: '',
    description: '',
    tag: '',
    kind: 'hackathon',
    mode: 'online',
    cityId: null,
    cityName: null,
    startsAt,
    endsAt: startsAt + 2 * DAY_MS - 4 * 60 * 60 * 1000,
    submissionDeadline: startsAt + 2 * DAY_MS,
    lateSubmissions: 'allow',
    links: [{ url: '', title: null }],
  }
}

export function toEventMutationArgs(values: EventFormValues) {
  return {
    name: values.name,
    description: values.description,
    tag: values.tag,
    kind: values.kind,
    mode: values.mode,
    cityId: values.mode === 'online' ? null : values.cityId,
    startsAt: values.startsAt,
    endsAt: values.endsAt,
    submissionDeadline: values.submissionDeadline,
    lateSubmissions: values.lateSubmissions,
    links: values.links,
  }
}

/** The host a link points at, shown as its label until one is typed. */
function linkHost(raw: string) {
  const trimmed = raw.trim()
  if (!trimmed) return null
  try {
    const url = new URL(
      /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`,
    )
    return url.hostname.includes('.')
      ? url.hostname.replace(/^www\./, '')
      : null
  } catch {
    return null
  }
}

function Field({
  id,
  label,
  hint,
  help,
  children,
}: {
  id: string
  label: string
  hint?: ReactNode
  /** A "?" with the rules this field controls. */
  help?: ReactNode[]
  children: ReactNode
}) {
  return (
    <div className="min-w-0">
      {help ? (
        <div className="mb-1.5 flex items-center gap-1.5">
          <label
            htmlFor={id}
            className="block font-mono text-label text-text-muted"
          >
            {label}
          </label>
          <HelpTip label={label} items={help} />
        </div>
      ) : (
        <label htmlFor={id} className={labelClass}>
          {label}
        </label>
      )}
      {children}
      {hint && <p className={hintClass}>{hint}</p>}
    </div>
  )
}

function useDebounced<T>(value: T, delayMs: number) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs)
    return () => window.clearTimeout(timer)
  }, [value, delayMs])
  return debounced
}

function TagHint({ tag, eventId }: { tag: string; eventId?: Id<'events'> }) {
  const normalized = normalizeTag(tag)
  const debounced = useDebounced(normalized, 300)
  const { data } = useQuery(tagAvailabilityQueryOptions(debounced, eventId))
  if (!normalized) {
    return <>projects submitted get this tag, so they show on its tag page.</>
  }
  if (data?.takenBy && data.tag === normalized) {
    return (
      <span className="text-danger">
        #{normalized} already belongs to{' '}
        <Link
          to="/e/$slug"
          params={{ slug: data.takenBy.slug }}
          className="underline"
        >
          {data.takenBy.name}
        </Link>
        . if that is your event, ask its organizers to add you; otherwise pick a
        more specific tag (e.g. add the year).
      </span>
    )
  }
  return (
    <>
      saved as <span className="font-mono">#{normalized}</span>
      {data && data.tag === normalized && data.projectCount > 0
        ? ` · already on ${data.projectCount} project${data.projectCount === 1 ? '' : 's'}`
        : ''}
    </>
  )
}

const noopSubscribe = () => () => {}

/**
 * Whether the browser draws `datetime-local` times on a 24-hour clock, in
 * which case the field gets its own AM/PM marker. False during SSR.
 */
function useTwentyFourHourClock() {
  return useSyncExternalStore(
    noopSubscribe,
    () =>
      new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions()
        .hour12 === false,
    () => false,
  )
}

/**
 * A `datetime-local` input with the picker button outside the box and an
 * AM/PM marker where the browser's calendar icon would sit.
 */
function DateTimeField({
  id,
  label,
  value,
  help,
  onChange,
}: {
  id: string
  label: string
  value: number
  help?: ReactNode[]
  onChange: (value: number) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const twentyFourHour = useTwentyFourHourClock()
  // Local wall-clock text depends on the browser's time zone (and new-event
  // defaults on the clock), so the server renders the field empty and the
  // value appears once hydrated.
  const hydrated = useHydrated()
  const shown = hydrated && Number.isFinite(value)
  const meridiem =
    twentyFourHour && shown
      ? new Date(value).getHours() < 12
        ? 'AM'
        : 'PM'
      : null

  function openPicker() {
    const input = inputRef.current
    if (!input) return
    try {
      input.showPicker()
    } catch {
      input.focus()
    }
  }

  return (
    <Field id={id} label={label} help={help}>
      <div className="flex items-center gap-1">
        <div className="relative min-w-0 flex-1">
          <Input
            ref={inputRef}
            id={id}
            type="datetime-local"
            value={shown ? toDateTimeLocalValue(value) : ''}
            className={cn(
              'h-9 px-2.5 tabular-nums md:text-label [&::-webkit-calendar-picker-indicator]:hidden',
              meridiem && 'pr-11',
            )}
            onChange={(event) =>
              onChange(fromDateTimeLocalValue(event.target.value))
            }
          />
          {meridiem && (
            <span
              data-testid="meridiem"
              className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 font-mono text-label text-text-muted"
            >
              {meridiem}
            </span>
          )}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`pick ${label} date and time`}
          onClick={openPicker}
        >
          <CalendarDays size={16} aria-hidden="true" />
        </Button>
      </div>
    </Field>
  )
}

/**
 * Create/edit form for an event. Dates are entered in local time and stored
 * as timestamps; the event page shows them in UTC.
 */
export function EventForm({
  initialValues,
  eventId,
  submitLabel,
  pendingLabel,
  error,
  pending,
  tagLocked = false,
  onSubmit,
  organizers,
  footer,
}: {
  initialValues: EventFormValues
  eventId?: Id<'events'>
  submitLabel: string
  pendingLabel: string
  error: string | null
  pending: boolean
  tagLocked?: boolean
  onSubmit: (values: EventFormValues) => void
  /** Co-organizer picker, shown after the links when creating an event. */
  organizers?: ReactNode
  footer?: ReactNode
}) {
  const [values, setValues] = useState(initialValues)
  const [cityQuery, setCityQuery] = useState('')
  const trimmedCityQuery = cityQuery.trim()
  const citySearch = useQuery(citiesSearchQueryOptions(trimmedCityQuery))
  const cities = trimmedCityQuery
    ? ((citySearch.data as Array<Doc<'cities'>> | undefined) ?? [])
    : []
  const formId = useId()
  const id = (name: string) => `${formId}-${name}`
  const set = <K extends keyof EventFormValues>(
    key: K,
    value: EventFormValues[K],
  ) => setValues((current) => ({ ...current, [key]: value }))

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    onSubmit({
      ...values,
      links: values.links.filter((link) => link.url.trim()),
    })
  }

  function setLink(
    index: number,
    patch: Partial<EventFormValues['links'][number]>,
  ) {
    set(
      'links',
      values.links.map((link, linkIndex) =>
        linkIndex === index ? { ...link, ...patch } : link,
      ),
    )
  }

  return (
    <div className="flex min-w-0 flex-col gap-8">
      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        <Field id={id('name')} label="name">
          <Input
            id={id('name')}
            value={values.name}
            maxLength={80}
            required
            placeholder="Build Weekend Bengaluru"
            onChange={(event) => set('name', event.target.value)}
          />
        </Field>

        <Field
          id={id('tag')}
          label="tag"
          help={tagRules(values.tag)}
          hint={
            tagLocked ? (
              'the tag is fixed once projects are submitted.'
            ) : (
              <TagHint tag={values.tag} eventId={eventId} />
            )
          }
        >
          <div className="relative">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-mono text-label text-text-muted"
            >
              #
            </span>
            <Input
              id={id('tag')}
              value={values.tag}
              maxLength={50}
              required
              disabled={tagLocked}
              className="pl-7 font-mono"
              placeholder="buildweekend-blr-26"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              onChange={(event) =>
                set('tag', event.target.value.replace(/^#+/, ''))
              }
            />
          </div>
        </Field>

        <div className="flex flex-wrap gap-x-6 gap-y-4">
          <Field id={id('kind')} label="kind">
            <NativeSelect
              id={id('kind')}
              wrapperClassName={compactSelectWrapper}
              className={compactSelect}
              value={values.kind}
              onChange={(event) => set('kind', event.target.value as EventKind)}
            >
              {Object.entries(EVENT_KIND_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field id={id('mode')} label="where">
            <NativeSelect
              id={id('mode')}
              wrapperClassName={compactSelectWrapper}
              className={compactSelect}
              value={values.mode}
              onChange={(event) => set('mode', event.target.value as EventMode)}
            >
              {Object.entries(EVENT_MODE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </div>

        {values.mode !== 'online' && (
          <div className="min-w-0">
            {values.cityId && values.cityName ? (
              <div>
                <span className={labelClass}>city</span>
                <div className="flex items-center gap-2">
                  <span className="text-body text-text">{values.cityName}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`remove ${values.cityName}`}
                    onClick={() =>
                      setValues((current) => ({
                        ...current,
                        cityId: null,
                        cityName: null,
                      }))
                    }
                  >
                    <X size={14} aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <label htmlFor={id('city')} className={labelClass}>
                  city (optional)
                </label>
                <CityCombobox
                  id={id('city')}
                  label="event city"
                  query={cityQuery}
                  onQueryChange={setCityQuery}
                  cities={cities}
                  searching={citySearch.isFetching}
                  onSelectCity={(city) => {
                    setCityQuery('')
                    setValues((current) => ({
                      ...current,
                      cityId: city._id,
                      cityName: city.displayName,
                    }))
                  }}
                  placeholder="search cities"
                />
              </>
            )}
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-3">
          <DateTimeField
            id={id('starts')}
            label="starts"
            value={values.startsAt}
            onChange={(value) => set('startsAt', value)}
          />
          <DateTimeField
            id={id('ends')}
            label="ends"
            value={values.endsAt}
            onChange={(value) => set('endsAt', value)}
          />
          <DateTimeField
            id={id('deadline')}
            label="submissions close"
            value={values.submissionDeadline}
            help={submissionRules}
            onChange={(value) => set('submissionDeadline', value)}
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 flex-col">
            <div className="flex items-center gap-1.5">
              <label htmlFor={id('late')} className="text-body text-text">
                accept late submissions
              </label>
              <HelpTip
                label="late submissions"
                items={lateRules(values.tag, values.lateSubmissions)}
              />
            </div>
            <span id={id('late-hint')} className="text-meta text-text-muted">
              late entries get a &quot;late&quot; badge in the gallery
            </span>
          </div>
          <Switch
            id={id('late')}
            aria-describedby={id('late-hint')}
            checked={values.lateSubmissions === 'allow'}
            onCheckedChange={(checked) =>
              set('lateSubmissions', checked ? 'allow' : 'block')
            }
          />
        </div>

        <Field
          id={id('description')}
          label="about"
          hint="what builders make, rules, prizes. plain text."
        >
          <Textarea
            id={id('description')}
            value={values.description}
            maxLength={2000}
            rows={5}
            onChange={(event) => set('description', event.target.value)}
          />
        </Field>

        <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
          <legend className={labelClass}>links</legend>
          <p className="m-0 -mt-1 text-meta text-text-muted">
            registration, submissions, website, chat. any https link.
          </p>
          {values.links.map((link, index) => (
            <div
              key={index}
              className="flex min-w-0 flex-wrap gap-2 sm:flex-nowrap"
            >
              <Input
                aria-label={`link ${index + 1} url`}
                value={link.url}
                inputMode="url"
                placeholder="https://"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                className="min-w-0 flex-[2]"
                onChange={(event) =>
                  setLink(index, { url: event.target.value })
                }
              />
              <Input
                aria-label={`link ${index + 1} label`}
                value={link.title ?? ''}
                maxLength={80}
                placeholder={linkHost(link.url) ?? 'label (optional)'}
                className="min-w-0 flex-1"
                onChange={(event) =>
                  setLink(index, { title: event.target.value || null })
                }
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="self-center"
                aria-label={`remove link ${index + 1}`}
                onClick={() =>
                  set(
                    'links',
                    values.links.filter((_, linkIndex) => linkIndex !== index),
                  )
                }
              >
                <X size={14} aria-hidden="true" />
              </Button>
            </div>
          ))}
          {values.links.length < MAX_LINKS && (
            <Button
              type="button"
              size="sm"
              className="self-start"
              onClick={() =>
                set('links', [...values.links, { url: '', title: null }])
              }
            >
              + add link
            </Button>
          )}
        </fieldset>

        {organizers}

        {error && (
          <p role="alert" className="m-0 font-mono text-label text-danger">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            type="submit"
            variant="primary"
            size="touch"
            disabled={pending}
          >
            {pending && (
              <Loader2 size={14} className="animate-spin" aria-hidden />
            )}
            {pending ? pendingLabel : submitLabel}
          </Button>
          {footer}
        </div>
      </form>
      <EventHowItWorks id={id('how-it-works')} groups={organizerGroups} />
    </div>
  )
}
