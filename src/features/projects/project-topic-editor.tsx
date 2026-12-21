import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useEffect, useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { tagSuggestionsQueryOptions } from '@/features/tags/queries'
import { normalizeTag } from '@/features/tags/tag'
import { Plus, X } from '@/lib/icons'
import { cn } from '@/lib/utils'

/** Existing tags that start with the draft, so builders reuse one spelling. */
function useTopicSuggestions(draft: string, exclude: string[]) {
  const prefix = normalizeTag(draft)
  const [debounced, setDebounced] = useState(prefix)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(prefix), 200)
    return () => window.clearTimeout(timer)
  }, [prefix])
  const { data = [] } = useQuery(
    tagSuggestionsQueryOptions(debounced.length >= 2 ? debounced : ''),
  )
  return data.filter((item) => !exclude.includes(item.topic))
}

type ProjectTopicEditorProps = {
  className?: string
  isOwnProject: boolean
  onAddTopic: () => void | Promise<void>
  onRemoveTopic: (topic: string) => void | Promise<void>
  pending: boolean
  setTopicDraft: (value: string) => void
  topicDraft: string
  topics: string[]
}

export function ProjectTopicEditor({
  className,
  isOwnProject,
  onAddTopic,
  onRemoveTopic,
  pending,
  setTopicDraft,
  topicDraft,
  topics,
}: ProjectTopicEditorProps) {
  const suggestionsId = useId()
  const suggestions = useTopicSuggestions(
    isOwnProject ? topicDraft : '',
    topics,
  )
  // Nothing to show or edit: render no element, so the header column's gap
  // does not open around an empty row.
  if (topics.length === 0 && !isOwnProject) {
    return null
  }

  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      {topics.map((topic) => (
        <span
          key={topic}
          className="inline-flex min-h-7 items-center gap-1 rounded-pill border border-line px-2.5 py-1 font-mono text-meta text-text-muted"
        >
          <Link
            to="/t/$tag"
            params={{ tag: topic }}
            className="rounded-control hover:text-text"
          >
            #{topic}
          </Link>
          {isOwnProject && (
            <button
              type="button"
              onClick={() => void onRemoveTopic(topic)}
              disabled={pending}
              className="inline-flex size-5 items-center justify-center rounded-full bg-transparent text-text-muted transition-colors hover:text-text pointer-coarse:-my-2 pointer-coarse:-mr-2 pointer-coarse:size-11"
              aria-label={`Remove ${topic}`}
            >
              <X size={12} />
            </button>
          )}
        </span>
      ))}
      {isOwnProject && (
        <form
          className="flex min-w-0 flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            void onAddTopic()
          }}
        >
          <Input
            value={topicDraft}
            onChange={(event) => setTopicDraft(event.target.value)}
            placeholder="add topic"
            aria-label="New topic"
            list={suggestionsId}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            // Chip height to sit in the chip row; 44px on touch. Input keeps
            // its 16px text below md so iOS does not zoom on focus.
            className="h-7 w-36 px-2.5 py-0 text-meta pointer-coarse:h-11"
          />
          <datalist id={suggestionsId}>
            {suggestions.map((item) => (
              <option key={item.topic} value={item.topic}>
                {item.projectCount === 1
                  ? '1 project'
                  : `${item.projectCount} projects`}
              </option>
            ))}
          </datalist>
          <Button
            type="submit"
            size="sm"
            className="pointer-coarse:min-h-11"
            disabled={!topicDraft.trim() || pending}
            aria-label="Add topic"
          >
            <Plus size={13} />
            topic
          </Button>
        </form>
      )}
    </div>
  )
}
