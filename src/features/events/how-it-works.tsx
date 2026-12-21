import type { ReactNode } from 'react'
import { TagLink } from '@/components/ui/tag-link'
import { normalizeTag } from '@/features/tags/tag'
import { formatEventTime } from './format'

/**
 * Plain-language rules for an event: taking part, tagging, late entries,
 * recorded commits and discovery. Shown on the event page and under the
 * event form (with the draft's values), so builders and organizers read the
 * same rules. Keep it in step with `convex/events.ts` and
 * `convex/lib/events.ts`.
 */
export function EventHowItWorks({
  id,
  tag,
  lateSubmissions,
  submissionDeadline,
}: {
  id: string
  tag: string
  lateSubmissions: 'allow' | 'block'
  submissionDeadline: number
}) {
  const normalized = normalizeTag(tag)
  const tagText: ReactNode = normalized ? (
    <TagLink tag={normalized} className="font-mono text-label text-text" />
  ) : (
    <span className="font-mono text-text">the event tag</span>
  )
  const deadline = Number.isFinite(submissionDeadline)
    ? formatEventTime(submissionDeadline)
    : 'the deadline'

  const groups: Array<{ title: string; items: ReactNode[] }> = [
    {
      title: 'taking part',
      items: [
        'join to appear under builders; submitting joins you too',
        'submissions open when the event starts',
        'up to 3 of your own visible projects per builder',
        'withdraw your submissions before leaving',
      ],
    },
    {
      title: 'tags',
      items: [
        <>submitting adds {tagText} to the project, on by default</>,
        'existing tags stay; add or remove more from the project page',
        <>projects with 20 tags already skip {tagText}, with a notice</>,
        <>withdrawing keeps {tagText} on the project</>,
      ],
    },
    {
      title: 'late entries',
      items: [
        <>on time until {deadline}</>,
        lateSubmissions === 'allow' ? (
          <>after that, entries get a late badge and still get {tagText}</>
        ) : (
          'after that, submissions close'
        ),
      ],
    },
    {
      title: 'commits',
      items: [
        'each submission records the latest commit at submit time',
        'the gallery links it to a diff against the newest code',
        'later pushes, even after the deadline, show in that diff',
      ],
    },
    {
      title: 'discovery',
      items: [
        'shareable by link from the start',
        'listed in events and explore after 3 submitters or 5 active builders',
        <>
          the {tagText} page lists every public project with the tag and links
          here
        </>,
        <>project cards in feeds, profiles and city pages show {tagText}</>,
        'explore search, topic filter and trending tags all include it',
        'every builder and gallery card links to a profile',
      ],
    },
  ]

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
          <ul className="m-0 flex list-disc flex-col gap-1 pl-5 text-body text-text marker:text-text-muted">
            {group.items.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}
