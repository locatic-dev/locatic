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

/** Whether a search box value asks for a tag (`#something`). */
export function getTagQuery(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed.startsWith('#')) return null
  const tag = normalizeTag(trimmed)
  return tag && tag.length <= 50 && !/^\d+$/.test(tag) ? tag : null
}
