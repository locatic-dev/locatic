export function normalizeTag(raw: string) {
  return raw
    .trim()
    .replace(/^#+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
}

export function isValidTag(tag: string) {
  return tag.length > 0 && tag.length <= 50 && !/^\d+$/.test(tag)
}

export function getTagQuery(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed.startsWith('#')) return null
  const tag = normalizeTag(trimmed)
  return isValidTag(tag) ? tag : null
}
