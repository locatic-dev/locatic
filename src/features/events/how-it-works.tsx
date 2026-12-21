import { useEffect, useRef, useState } from 'react'
import type { PointerEvent, ReactNode } from 'react'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { TagLink } from '@/components/ui/tag-link'
import { normalizeTag } from '@/features/tags/tag'
import { CircleHelp } from '@/lib/icons'

/*
 * Plain-language event rules, shared by the event form and the event page.
 * Field-specific rules sit in a "?" next to the field; only rules with no
 * field of their own (taking part, discovery) get the section below. Keep
 * them in step with `convex/events.ts` and `convex/lib/events.ts`.
 */

/** The event tag as a link, or plain "the tag" while the draft has none. */
function TagText({ tag }: { tag: string }) {
  const normalized = normalizeTag(tag)
  return normalized ? (
    <TagLink tag={normalized} className="font-mono text-label text-text" />
  ) : (
    <>the tag</>
  )
}

export function tagRules(tag: string): ReactNode[] {
  const tagText = <TagText tag={tag} />
  return [
    <>submitting adds {tagText} to the project, on by default</>,
    'existing tags stay; owners add or remove more on the project page',
    'projects that already have 20 tags skip it, with a notice',
    'withdrawing a submission keeps the tag on the project',
    'its tag page lists every public project with it and links back here',
  ]
}

export const submissionRules: ReactNode[] = [
  'submissions open when the event starts',
  'up to 3 of your own visible projects per builder',
  'each submission records the latest commit at submit time',
  'the gallery links that commit to a diff against the newest code',
]

export function lateRules(
  tag: string,
  lateSubmissions: 'allow' | 'block',
): ReactNode[] {
  return lateSubmissions === 'allow'
    ? [
        'entries after the deadline are accepted with a late badge',
        <>late entries still get {<TagText tag={tag} />}</>,
        'the badge comes from submit time and never changes',
      ]
    : ['submissions close at the deadline; nothing late is accepted']
}

function RuleList({ items }: { items: ReactNode[] }) {
  return (
    <ul className="m-0 flex list-disc flex-col gap-1 pl-5 text-body text-text marker:text-text-muted">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  )
}

/** A "?" button that opens a field's rules. */
/** How long a hover-opened tip waits before closing, so the pointer can reach it. */
const HOVER_CLOSE_DELAY_MS = 150

/*
 * Opens on mouse hover and on click. Hover-opened tips close when the pointer
 * leaves both the "?" and the tip; clicking pins one open until Escape or an
 * outside click. Touch and keyboard open it by tapping or Enter, as before.
 */
export function HelpTip({
  label,
  items,
}: {
  label: string
  items: ReactNode[]
}) {
  const [open, setOpen] = useState(false)
  const openedByHover = useRef(false)
  const closeTimer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(closeTimer.current), [])

  function hoverIn(event: PointerEvent) {
    if (event.pointerType !== 'mouse') return
    window.clearTimeout(closeTimer.current)
    if (!open) {
      openedByHover.current = true
      setOpen(true)
    }
  }

  function hoverOut(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || !openedByHover.current) return
    closeTimer.current = window.setTimeout(() => {
      openedByHover.current = false
      setOpen(false)
    }, HOVER_CLOSE_DELAY_MS)
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        window.clearTimeout(closeTimer.current)
        openedByHover.current = false
        setOpen(next)
      }}
    >
      <PopoverTrigger
        aria-label={`how ${label} works`}
        className="-my-1 inline-flex size-5 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors hover:text-text pointer-coarse:size-11 pointer-coarse:-m-3"
        onPointerEnter={hoverIn}
        onPointerLeave={hoverOut}
        onClick={(event) => {
          // A click on a hover-opened tip pins it instead of closing it.
          if (open && openedByHover.current) {
            event.preventDefault()
            window.clearTimeout(closeTimer.current)
            openedByHover.current = false
          }
        }}
      >
        <CircleHelp size={14} aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-80"
        onPointerEnter={hoverIn}
        onPointerLeave={hoverOut}
        // Hovering reads the tip; it should not pull focus from the form.
        onOpenAutoFocus={(event) => {
          if (openedByHover.current) event.preventDefault()
        }}
      >
        <p className="m-0 mb-2 font-mono text-label text-text-muted">{label}</p>
        <RuleList items={items} />
      </PopoverContent>
    </Popover>
  )
}

type RuleGroup = { title: string; items: ReactNode[] }

/** What happens to an event once it exists, for the people creating one. */
export const organizerGroups: RuleGroup[] = [
  {
    title: 'after you create it',
    items: [
      'it starts unlisted; share its link to bring builders in',
      'builders join and submit from the event page',
      'joined builders and their projects appear there as they come in',
      'any organizer can withdraw a submission',
      'add co-organizers here or later from the edit page, up to 5 in all',
      'the tag is fixed once the first project is submitted',
    ],
  },
  {
    title: 'getting found',
    items: [
      'listed in events and explore after 3 submitters or 5 active builders',
      'explore shows events on now, starting within 14 days, or ended within 14 days',
      'events nobody but the organizers submitted to are deleted 14 days after the deadline',
      'the tag page, explore search and trending tags surface its projects',
    ],
  },
]

/** Taking part, for builders looking at an event. Sits next to its actions. */
export const participantRules: ReactNode[] = [
  'join to show under builders; submitting joins you too',
  'submit up to 3 of your own visible projects',
  'visitors see only builders with public profiles',
  'withdraw your submissions before leaving',
]

/** How builders and visitors find an event and its projects. */
export const discoveryGroups: RuleGroup[] = [
  {
    title: 'discovery',
    items: [
      'listed in events and explore after 3 submitters or 5 active builders',
      'explore shows events on now, starting within 14 days, or ended within 14 days',
      'submitted project cards and pages link back to the event',
      'tagged project cards in feeds, profiles and city pages link to the tag page',
      'explore search, topic filter and trending tags include the tag',
      'every builder and gallery card links to a profile',
    ],
  },
]

/** The rules with no field or action of their own. */
export function EventHowItWorks({
  id,
  groups,
}: {
  id: string
  groups: RuleGroup[]
}) {
  return (
    <section
      aria-labelledby={id}
      className="flex min-w-0 flex-col gap-4 border-t border-line pt-6"
    >
      <h2 id={id} className="m-0 text-title text-text">
        how it works
      </h2>
      {groups.map((group) => (
        <div key={group.title} className="flex min-w-0 flex-col gap-1.5">
          <h3 className="m-0 font-mono text-label text-text-muted">
            {group.title}
          </h3>
          <RuleList items={group.items} />
        </div>
      ))}
    </section>
  )
}
