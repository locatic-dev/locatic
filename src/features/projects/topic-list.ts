import { normalizeProjectTopic } from '../../../convex/lib/topics'

const MAX_TOPIC_LENGTH = 50

export function toValidProjectTopic(raw: string): string | null {
  const topic = normalizeProjectTopic(raw.replace(/^#+/, ''))
  if (!topic || topic.length > MAX_TOPIC_LENGTH || /^\d+$/.test(topic)) {
    return null
  }
  return topic
}

export function toValidProjectTopics(rawTopics: readonly string[]): string[] {
  const topics: string[] = []
  for (const raw of rawTopics) {
    const topic = toValidProjectTopic(raw)
    if (!topic || topics.includes(topic)) continue
    topics.push(topic)
  }
  return topics
}
