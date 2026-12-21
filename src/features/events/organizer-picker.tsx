import { useQuery } from '@tanstack/react-query'
import { useEffect, useId, useState, type KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { LxAvatar } from '@/components/ui/lx-avatar'
import { builderSearchQueryOptions } from '@/integrations/convex/query-options'
import { Plus, Search, X } from '@/lib/icons'

/** A builder picked as an organizer: enough to show them and add them. */
export type OrganizerCandidate = {
  username: string
  displayName: string
  avatarUrl: string | null
}

/** Mirrors `EVENT_LIMITS.organizersMax` in convex/lib/events (client code can't import it). */
export const MAX_EVENT_ORGANIZERS = 5

const SUGGESTION_LIMIT = 6

/** GitHub's username rules: letters, digits and single inner hyphens. */
const GITHUB_USERNAME = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i

const sameUsername = (a: string, b: string) =>
  a.toLowerCase() === b.toLowerCase()

/**
 * Search builders by name or GitHub username and pick one as an organizer.
 * Suggestions come from Explore's builder search, so builders hidden from
 * Explore never show; typing an exact username still offers "add @name",
 * which the server checks when it is added.
 */
export function OrganizerPicker({
  id,
  label,
  exclude,
  onPick,
  describedBy,
  placeholder = 'search by name or @username',
}: {
  id?: string
  label: string
  describedBy?: string
  /** Usernames already organizing, left out of the suggestions. */
  exclude: string[]
  onPick: (candidate: OrganizerCandidate) => void
  placeholder?: string
}) {
  const generatedId = useId()
  const inputId = id ?? `organizer-picker-${generatedId}`
  const listboxId = `${inputId}-options`
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const term = query.trim().replace(/^@/, '')
  const search = useQuery(
    builderSearchQueryOptions({ q: term, limit: SUGGESTION_LIMIT }),
  )

  const isExcluded = (username: string) =>
    exclude.some((taken) => sameUsername(taken, username))
  const suggestions: OrganizerCandidate[] = (search.data ?? [])
    .filter((builder) => !isExcluded(builder.githubUsername))
    .map((builder) => ({
      username: builder.githubUsername,
      displayName: builder.displayName,
      avatarUrl: builder.avatarUrl ?? null,
    }))
  const offerTyped =
    GITHUB_USERNAME.test(term) &&
    !isExcluded(term) &&
    !suggestions.some((builder) => sameUsername(builder.username, term))
  const options: OrganizerCandidate[] = offerTyped
    ? [...suggestions, { username: term, displayName: term, avatarUrl: null }]
    : suggestions

  const showListbox = term.length > 0 && open && options.length > 0
  const statusMessage =
    term.length > 0 && open && options.length === 0
      ? search.isFetching
        ? 'searching…'
        : 'no builders match'
      : null
  const active = showListbox && activeIndex >= 0 ? options[activeIndex] : null

  useEffect(() => {
    setActiveIndex((current) =>
      showListbox
        ? current >= 0 && current < options.length
          ? current
          : 0
        : -1,
    )
  }, [showListbox, options.length])

  const close = () => {
    setOpen(false)
    setActiveIndex(-1)
  }

  const pick = (candidate: OrganizerCandidate) => {
    onPick(candidate)
    setQuery('')
    close()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      close()
      return
    }
    if (options.length === 0) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setOpen(true)
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActiveIndex(
        (current) => (current + step + options.length) % options.length,
      )
      return
    }
    if (event.key === 'Enter') {
      // Enter never submits the surrounding form from here.
      event.preventDefault()
      if (active) pick(active)
    }
  }

  const optionId = (candidate: OrganizerCandidate) =>
    `${listboxId}-${candidate.username.toLowerCase()}`

  return (
    <div className="relative min-w-0">
      <div className="relative">
        <Search
          size={14}
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-muted"
        />
        <Input
          id={inputId}
          type="text"
          role="combobox"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-label={label}
          aria-describedby={describedBy}
          aria-autocomplete="list"
          aria-expanded={showListbox}
          aria-controls={showListbox ? listboxId : undefined}
          aria-activedescendant={active ? optionId(active) : undefined}
          placeholder={placeholder}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setOpen(event.target.value.trim().length > 0)
          }}
          onFocus={() => setOpen(term.length > 0)}
          onBlur={close}
          onKeyDown={handleKeyDown}
          className="pl-9"
        />
      </div>

      {showListbox && (
        <div
          id={listboxId}
          role="listbox"
          aria-label={label}
          // Keeps focus in the input on option presses; blur closes the list.
          onMouseDown={(event) => event.preventDefault()}
          className="absolute left-0 z-10 mt-1 max-h-72 w-full overflow-y-auto rounded-card border border-line bg-surface shadow-floating"
        >
          {options.map((candidate, index) => {
            const typed = offerTyped && index === options.length - 1
            return (
              // ARIA combobox pattern: the input handles the keyboard through
              // aria-activedescendant; options only take pointer clicks.
              // oxlint-disable-next-line jsx-a11y/click-events-have-key-events
              <div
                key={candidate.username.toLowerCase()}
                id={optionId(candidate)}
                role="option"
                tabIndex={-1}
                aria-selected={index === activeIndex}
                onClick={() => pick(candidate)}
                onMouseEnter={() => setActiveIndex(index)}
                className="relative flex min-h-11 cursor-pointer items-center gap-3 border-b border-line px-3 py-2 transition-colors before:absolute before:inset-y-0 before:left-0 before:w-0.5 last:border-b-0 aria-selected:bg-selected aria-selected:before:bg-selected-bar"
              >
                {typed ? (
                  <span className="min-w-0 flex-1 font-mono text-label wrap-anywhere text-text">
                    add @{candidate.username}
                  </span>
                ) : (
                  <>
                    <LxAvatar
                      name={candidate.displayName}
                      avatarUrl={candidate.avatarUrl}
                      size={24}
                      decorative
                    />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-label wrap-anywhere text-text">
                        {candidate.displayName}
                      </span>
                      <span className="font-mono text-meta wrap-anywhere text-text-muted">
                        @{candidate.username}
                      </span>
                    </span>
                  </>
                )}
                <Plus
                  size={12}
                  aria-hidden="true"
                  className="text-text-muted"
                />
              </div>
            )
          })}
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="absolute left-0 z-10 mt-1 w-full rounded-card border border-line bg-surface px-3 py-3 font-mono text-label text-text-muted shadow-floating"
        >
          {statusMessage}
        </div>
      )}
    </div>
  )
}

/** One organizer: avatar, name and @username, with an optional remove. */
export function OrganizerRow({
  person,
  onRemove,
}: {
  person: OrganizerCandidate
  onRemove?: () => void
}) {
  return (
    <li className="flex min-w-0 items-center gap-3">
      <LxAvatar
        name={person.displayName}
        avatarUrl={person.avatarUrl}
        size={24}
        decorative
      />
      <span className="min-w-0 flex-1 text-body wrap-anywhere text-text">
        {person.displayName}{' '}
        <span className="font-mono text-meta text-text-muted">
          @{person.username}
        </span>
      </span>
      {onRemove && (
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label={`remove @${person.username}`}
          onClick={onRemove}
        >
          <X size={14} aria-hidden="true" />
        </Button>
      )}
    </li>
  )
}

/** Co-organizers chosen while creating an event; saved with it. */
export function CoOrganizerField({
  id,
  value,
  max,
  creatorUsername,
  onChange,
}: {
  id: string
  value: OrganizerCandidate[]
  /** How many besides the creator. */
  max: number
  /** Left out of the suggestions: the creator organizes already. */
  creatorUsername?: string
  onChange: (next: OrganizerCandidate[]) => void
}) {
  const full = value.length >= max
  const exclude = value.map((person) => person.username)
  if (creatorUsername) exclude.push(creatorUsername)
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
      <legend className="mb-1.5 block font-mono text-label text-text-muted">
        co-organizers (optional)
      </legend>
      <p id={`${id}-hint`} className="m-0 -mt-1 text-meta text-text-muted">
        they can edit the event, withdraw entries and add organizers. up to{' '}
        {max} besides you.
      </p>
      {value.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {value.map((person) => (
            <OrganizerRow
              key={person.username.toLowerCase()}
              person={person}
              onRemove={() =>
                onChange(
                  value.filter(
                    (other) => !sameUsername(other.username, person.username),
                  ),
                )
              }
            />
          ))}
        </ul>
      )}
      {full ? (
        <p className="m-0 font-mono text-meta text-text-muted">
          that's the most an event can have.
        </p>
      ) : (
        <OrganizerPicker
          id={id}
          label="add a co-organizer"
          describedBy={`${id}-hint`}
          exclude={exclude}
          onPick={(person) => onChange([...value, person])}
        />
      )}
    </fieldset>
  )
}
