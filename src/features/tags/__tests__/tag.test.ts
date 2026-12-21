import { describe, expect, it } from 'vitest'
import { normalizeProjectTopic } from '../../../../convex/lib/topics'
import { getTagQuery, normalizeTag } from '../tag'

describe('tags', () => {
  it('normalizes like the server so spellings share one page', () => {
    for (const raw of ['HackX 2026', 'hackx--2026', ' hackx_2026 ']) {
      expect(normalizeTag(raw)).toBe(normalizeProjectTopic(raw))
    }
    expect(normalizeTag('#HackX 2026')).toBe('hackx-2026')
  })

  it('treats only #-prefixed searches as tag searches', () => {
    expect(getTagQuery('#BuildWeekend')).toBe('buildweekend')
    expect(getTagQuery('buildweekend')).toBeNull()
    expect(getTagQuery('#')).toBeNull()
    expect(getTagQuery('#2026')).toBeNull()
  })
})
