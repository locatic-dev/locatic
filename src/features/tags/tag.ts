/**
 * Client copy of the server's tag normalization (`normalizeProjectTopic`):
 * `#HackX 2026` and `hackx-2026` open the same page.
 */
export function normalizeTag(raw: string) {
  return raw
    .trim()
    .replace(/^#+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
}

/** Whether a normalized tag could be a topic (the server's `parseTagQuery`). */
export function isValidTag(tag: string) {
  return tag.length > 0 && tag.length <= 50 && !/^\d+$/.test(tag)
}

/** Whether a search box value asks for a tag (`#something`). */
export function getTagQuery(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed.startsWith('#')) return null
  const tag = normalizeTag(trimmed)
  return isValidTag(tag) ? tag : null
}
