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
        'join to show up under builders. submitting a project joins you too.',
        'submissions open when the event starts. each builder can submit up to 3 of their own projects, and a project must be visible on Locatic.',
        'visitors only see builders with public profiles in the builders list.',
        'to leave, withdraw your submissions first. withdrawing takes a project out of the gallery.',
      ],
    },
    {
      title: 'tags',
      items: [
        <>
          submitting adds {tagText} to the project&apos;s tags. it is on by
          default and can be switched off in the submit dialog.
        </>,
        'the project keeps its other tags, and its owner can add or remove tags any time from the project page.',
        <>
          a project holds at most 20 tags. if it is full, {tagText} is skipped
          and the builder is told to make room.
        </>,
        <>
          withdrawing does not remove {tagText} from the project; remove it on
          the project page if you want it gone.
        </>,
      ],
    },
    {
      title: 'late entries',
      items: [
        <>
          entries submitted by {deadline} are on time. times on event pages are
          shown in UTC.
        </>,
        lateSubmissions === 'allow'
          ? `after that, entries are still accepted with a "late" badge in the gallery. late entries get ${normalized ? `#${normalized}` : 'the tag'} the same way.`
          : 'after that, submissions close and no new entries are accepted.',
        ...(lateSubmissions === 'allow'
          ? [
              'the late badge comes from the submission time, so it never changes later.',
            ]
          : []),
      ],
    },
    {
      title: 'commits',
      items: [
        'when a project is submitted, Locatic records the time and the latest commit on its repository at that moment.',
        'the gallery shows that commit. it links to a comparison with the newest code, so anyone can see what changed after submitting, including commits pushed after the deadline.',
        'builders can keep pushing. later commits are not blocked or badged; the recorded commit is the snapshot judges can compare against.',
      ],
    },
    {
      title: 'finding the event and its builders',
      items: [
        'the event page is shareable by link from the moment it is created.',
        'it joins the events list and the Explore events block once 3 builders submit or 5 builders with public work join. Explore shows events on now, starting within 14 days, and ended in the last 14 days.',
        <>
          the {tagText} tag page lists every visible project with the tag,
          submitted or not (except builders hidden from Explore), links back to
          this event, and can be filtered by city.
        </>,
        <>
          tagged projects carry {tagText} on their cards in feeds, profiles and
          city pages, so anyone who sees one can open the tag and then the
          event.
        </>,
        'Explore search and its topic filter match the tag too, and active tags appear among trending tags.',
        'every gallery card and builder in the list links to the builder’s profile and their other work.',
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
