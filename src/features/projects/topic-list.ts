import { normalizeProjectTopic } from '../../../convex/lib/topics'

const MAX_TOPIC_LENGTH = 50

/** One topic as the server would store it, or null when it would reject it. */
export function toValidProjectTopic(raw: string): string | null {
  const topic = normalizeProjectTopic(raw.replace(/^#+/, ''))
  if (!topic || topic.length > MAX_TOPIC_LENGTH || /^\d+$/.test(topic)) {
    return null
  }
  return topic
}

/**
 * The topics list to send to `updateTopics`: normalized, deduped, and
 * without entries the server rejects. Older rows and GitHub topics can
 * hold such entries, and one bad topic would otherwise fail every edit.
 */
export function toValidProjectTopics(rawTopics: readonly string[]): string[] {
  const topics: string[] = []
  for (const raw of rawTopics) {
    const topic = toValidProjectTopic(raw)
    if (!topic || topics.includes(topic)) continue
    topics.push(topic)
  }
  return topics
}
