import { useQuery } from '@tanstack/react-query'
import { Link, useLocation } from '@tanstack/react-router'
import { useMutation, usePaginatedQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { api } from '../../../convex/_generated/api'
import { Button } from '@/components/ui/button'
import { cardSheetClass } from '@/components/ui/card-sheet'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { EmptyState } from '@/components/ui/empty-state'
import { LxAvatar } from '@/components/ui/lx-avatar'
import { ProjectCard } from '@/components/ui/project-card'
import { TagLink } from '@/components/ui/tag-link'
import { SignInLink } from '@/features/explore/components/sign-in-link'
import { toProjectCardData } from '@/features/project-card-preview'
import { getActionErrorMessage } from '@/lib/action-error'
import {
  CalendarDays,
  ExternalLink,
  Flag,
  GitCommitHorizontal,
  Globe,
  Rocket,
} from '@/lib/icons'
import { toSafeRelativeUrl } from '@/lib/safe-redirect'
import { cn } from '@/lib/utils'
import {
  EVENT_KIND_LABELS,
  EVENT_MODE_LABELS,
  EVENT_PHASE_LABELS,
  LINK_KIND_LABELS,
  describeEventCounts,
  formatEventDates,
  formatEventTime,
} from './format'
import {
  discoveryGroups,
  EventHowItWorks,
  HelpTip,
  lateRules,
  participantRules,
  submissionRules,
  tagRules,
} from './how-it-works'
import {
  EVENT_GALLERY_PAGE_SIZE,
  eventParticipantsQueryOptions,
} from './queries'
import { SubmitProjectDialog } from './submit-dialog'

export type EventPagePayload = NonNullable<
  FunctionReturnType<typeof api.events.getBySlug>
>

const REPORT_REASONS = [
  ['spam', 'spam or advertising'],
  ['not_a_build_event', 'not a build event'],
  ['misleading', 'misleading details'],
  ['abuse', 'abusive content'],
] as const

function Section({
  id,
  title,
  meta,
  children,
}: {
  id: string
  title: string
  meta?: ReactNode
  children: ReactNode
}) {
  return (
    <section
      aria-labelledby={id}
      className="flex min-w-0 flex-col gap-3 border-t border-line pt-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id={id} className="m-0 text-title text-text">
          {title}
        </h2>
        {meta && (
          <span className="font-mono text-meta text-text-muted">{meta}</span>
        )}
      </div>
      {children}
    </section>
  )
}

function PhaseBadge({ phase }: { phase: EventPagePayload['phase'] }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-pill border px-2 py-0.5 font-mono text-meta',
        phase === 'live' || phase === 'submissions'
          ? 'border-brand/40 text-brand'
          : 'border-line text-text-muted',
      )}
    >
      {(phase === 'live' || phase === 'submissions') && (
        <span aria-hidden="true" className="size-1.5 rounded-full bg-brand" />
      )}
      {EVENT_PHASE_LABELS[phase]}
    </span>
  )
}

function EventLinks({ links }: { links: EventPagePayload['links'] }) {
  if (links.length === 0) return null
  return (
    <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2">
      {links.map((link) => {
        const host = new URL(link.url).hostname.replace(/^www\./, '')
        return (
          <li key={link.url}>
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer nofollow ugc"
              className="lx-card flex min-h-11 items-center gap-3 rounded-card border border-line bg-surface px-4 py-3"
            >
              <Globe
                size={16}
                strokeWidth={1.4}
                aria-hidden="true"
                className="shrink-0 text-text-muted"
              />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-body text-text wrap-anywhere">
                  {link.title ?? LINK_KIND_LABELS[link.kind]}
                </span>
                <span className="truncate font-mono text-meta text-text-muted">
                  {host}
                </span>
              </span>
              <ExternalLink
                size={14}
                aria-hidden="true"
                className="shrink-0 text-text-muted"
              />
            </a>
          </li>
        )
      })}
    </ul>
  )
}

function PeopleList({
  people,
  label,
}: {
  people: EventPagePayload['organizers']
  label: string
}) {
  return (
    <ul aria-label={label} className="m-0 flex list-none flex-wrap gap-2 p-0">
      {people.map((person) => (
        <li key={String(person.userId)}>
          <Link
            to="/u/$username"
            params={{ username: person.username }}
            search={{ tab: 'projects' }}
            className="flex min-h-11 items-center gap-2 rounded-pill border border-line py-1 pr-3 pl-1 text-label text-text hover:border-line-strong"
          >
            <LxAvatar
              name={person.displayName}
              avatarUrl={person.avatarUrl}
              size={28}
            />
            <span className="max-w-40 truncate">{person.displayName}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

function ReportMenu({ event }: { event: EventPagePayload }) {
  const report = useMutation(api.events.report)
  if (!event.viewer || event.viewer.isOrganizer) return null
  if (event.viewer.hasReported) {
    return <span className="font-mono text-meta text-text-muted">reported</span>
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="touch" aria-label="report this event">
          <Flag size={14} aria-hidden="true" />
          report
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>why report it?</DropdownMenuLabel>
        {REPORT_REASONS.map(([reason, label]) => (
          <DropdownMenuItem
            key={reason}
            onSelect={() => {
              report({ eventId: event._id, reason })
                .then(() => toast.success('thanks, the report was recorded'))
                .catch((error: unknown) =>
                  toast.error(getActionErrorMessage(error)),
                )
            }}
          >
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function EventActions({
  event,
  onSubmit,
}: {
  event: EventPagePayload
  onSubmit: () => void
}) {
  const location = useLocation()
  const join = useMutation(api.events.join)
  const leave = useMutation(api.events.leave)
  const [pending, setPending] = useState(false)
  const canSubmit = event.submission.allowed

  if (!event.viewer) {
    const redirect =
      toSafeRelativeUrl(`${location.pathname}?submit=1`) ?? undefined
    return (
      <div className="lx-stack-actions">
        <SignInLink
          label="sign in to submit a project"
          redirect={redirect}
          variant="primary"
        >
          sign in to submit
        </SignInLink>
        <HelpTip label="taking part" items={participantRules} />
      </div>
    )
  }

  async function toggleParticipation() {
    setPending(true)
    try {
      if (event.viewer?.isParticipant) {
        await leave({ eventId: event._id })
      } else {
        await join({ eventId: event._id })
      }
    } catch (error) {
      toast.error(getActionErrorMessage(error))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="lx-stack-actions">
      {canSubmit && (
        <Button variant="primary" size="touch" onClick={onSubmit}>
          <Rocket size={14} aria-hidden="true" />
          {event.viewer.submissionCount > 0
            ? 'submit another'
            : 'submit project'}
        </Button>
      )}
      {event.phase !== 'ended' && event.viewer.submissionCount === 0 && (
        <Button
          size="touch"
          disabled={pending}
          aria-pressed={event.viewer.isParticipant}
          onClick={() => void toggleParticipation()}
        >
          {event.viewer.isParticipant ? "i'm in ✓" : "i'm participating"}
        </Button>
      )}
      {event.viewer.isOrganizer && (
        <Button asChild size="touch">
          <Link to="/events/$slug/edit" params={{ slug: event.slug }}>
            edit event
          </Link>
        </Button>
      )}
      <HelpTip label="taking part" items={participantRules} />
      <ReportMenu event={event} />
    </div>
  )
}

function GalleryRow({
  row,
}: {
  row: FunctionReturnType<typeof api.events.listSubmissions>['page'][number]
}) {
  const withdraw = useMutation(api.events.withdraw)
  const project = row.project
  const commitUrl = row.commitSha
    ? `https://github.com/${project.fullName}/compare/${row.commitSha}...HEAD`
    : null
  return (
    <div className="flex flex-col bg-surface">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 pt-3 font-mono text-meta text-text-muted">
        <span>submitted {formatEventTime(row.submittedAt)}</span>
        {row.isLate && (
          <span className="rounded-pill border border-warning/50 px-1.5 text-warning">
            late
          </span>
        )}
        {commitUrl && (
          <a
            href={commitUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 hover:text-text"
            title="changes since submission"
          >
            <GitCommitHorizontal size={12} aria-hidden="true" />
            {row.commitSha!.slice(0, 7)}
            <span className="sr-only">: changes since submission</span>
          </a>
        )}
        {row.canWithdraw && (
          <button
            type="button"
            className="ml-auto rounded-control px-1 hover:text-danger"
            onClick={() => {
              withdraw({ submissionId: row.submissionId })
                .then(() => toast.success('submission withdrawn'))
                .catch((error: unknown) =>
                  toast.error(getActionErrorMessage(error)),
                )
            }}
          >
            withdraw
          </button>
        )}
      </div>
      <ProjectCard
        variant="row"
        className="pt-2"
        project={toProjectCardData(project)}
        authorLink={{
          username: project.authorHandle,
          search: { tab: 'projects' },
        }}
        projectLink={{ owner: project.owner, repo: project.repo }}
        showActions={false}
      />
    </div>
  )
}

function Gallery({ event }: { event: EventPagePayload }) {
  const submissions = usePaginatedQuery(
    api.events.listSubmissions,
    { eventId: event._id },
    { initialNumItems: EVENT_GALLERY_PAGE_SIZE },
  )
  return (
    <Section
      id="event-gallery"
      title="gallery"
      meta={
        event.submissionCount === 1
          ? '1 project'
          : `${event.submissionCount} projects`
      }
    >
      {submissions.status === 'LoadingFirstPage' ? (
        <p className="m-0 font-mono text-meta text-text-muted">loading…</p>
      ) : submissions.results.length === 0 ? (
        <EmptyState
          size="compact"
          headingLevel={3}
          icon={<Rocket size={28} strokeWidth={1.2} />}
          title="no projects submitted yet"
          description={
            event.phase === 'upcoming'
              ? 'submissions open when the event starts.'
              : 'builders who took part can submit their project here.'
          }
        />
      ) : (
        <div className={cardSheetClass}>
          {submissions.results.map((row) => (
            <GalleryRow key={String(row.submissionId)} row={row} />
          ))}
        </div>
      )}
      {(submissions.status === 'CanLoadMore' ||
        submissions.status === 'LoadingMore') && (
        <div className="py-3 text-center">
          <Button
            size="meta"
            onClick={() => submissions.loadMore(EVENT_GALLERY_PAGE_SIZE)}
            disabled={submissions.status === 'LoadingMore'}
          >
            {submissions.status === 'LoadingMore' ? 'loading…' : 'load more'}
          </Button>
        </div>
      )}
    </Section>
  )
}

function Participants({ event }: { event: EventPagePayload }) {
  const { data: people = [] } = useQuery(
    eventParticipantsQueryOptions(event._id),
  )
  if (event.participantCount === 0) return null
  return (
    <Section
      id="event-participants"
      title="builders"
      meta={
        event.participantCount === 1
          ? '1 taking part'
          : `${event.participantCount} taking part`
      }
    >
      <PeopleList people={people} label="builders taking part" />
    </Section>
  )
}

/**
 * An event's page: what it is, where it lives elsewhere (Luma, Devpost),
 * who runs it, who takes part, and the gallery of submitted projects.
 */
export function EventPageView({
  event,
  initialSubmitOpen = false,
}: {
  event: EventPagePayload
  initialSubmitOpen?: boolean
}) {
  const [submitOpen, setSubmitOpen] = useState(
    initialSubmitOpen && event.submission.allowed && event.viewer !== null,
  )
  const place = [
    EVENT_KIND_LABELS[event.kind],
    EVENT_MODE_LABELS[event.mode],
    event.cityName,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <div className="lx-page-width-feed flex flex-col gap-6">
      {event.isHidden && (
        <p
          role="status"
          className="m-0 rounded-card border border-danger/40 px-4 py-3 text-body text-danger"
        >
          this event was hidden after reports from several builders. only
          organizers can see it.
        </p>
      )}
      <header className="flex min-w-0 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <PhaseBadge phase={event.phase} />
          <span className="font-mono text-meta text-text-muted">{place}</span>
        </div>
        <h1 className="m-0 text-headline text-text wrap-anywhere">
          {event.name}
        </h1>
        <p className="m-0 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-meta text-text-muted">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays size={13} aria-hidden="true" />
            {formatEventDates(event.startsAt, event.endsAt)}
          </span>
          <span className="inline-flex items-center gap-1">
            <TagLink tag={event.tag} className="font-mono" />
            <HelpTip label="the tag" items={tagRules(event.tag)} />
          </span>
          <span>{describeEventCounts(event)}</span>
        </p>
        <p className="m-0 flex flex-wrap items-center gap-1 font-mono text-meta text-text-muted">
          submissions close {formatEventTime(event.submissionDeadline)}
          {event.lateSubmissions === 'allow' ? ' · late entries marked' : ''}
          <HelpTip
            label="submissions"
            items={[
              ...submissionRules,
              ...lateRules(event.tag, event.lateSubmissions),
            ]}
          />
        </p>
        {!event.isListed && !event.isHidden && (
          <p className="m-0 text-meta text-text-muted">
            unlisted: shareable by link. it appears in events once a few
            builders submit or join.
          </p>
        )}
      </header>

      <EventActions event={event} onSubmit={() => setSubmitOpen(true)} />

      <EventLinks links={event.links} />

      {event.description && (
        <p className="m-0 text-body whitespace-pre-line text-text wrap-anywhere">
          {event.description}
        </p>
      )}

      {event.organizers.length > 0 && (
        <Section id="event-organizers" title="organizers">
          <PeopleList people={event.organizers} label="organizers" />
        </Section>
      )}

      <Gallery event={event} />
      <Participants event={event} />

      <EventHowItWorks id="event-how-it-works" groups={discoveryGroups} />

      {event.viewer && (
        <SubmitProjectDialog
          eventId={event._id}
          tag={event.tag}
          isLate={event.submission.allowed && event.submission.isLate}
          open={submitOpen}
          onOpenChange={setSubmitOpen}
        />
      )}
    </div>
  )
}
