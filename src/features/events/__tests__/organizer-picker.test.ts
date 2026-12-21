import { describe, expect, it } from 'vitest'
import { EVENT_LIMITS } from '../../../../convex/lib/events'
import { MAX_EVENT_ORGANIZERS } from '../organizer-picker'

describe('organizer picker limits', () => {
  it('matches the server organizer limit', () => {
    expect(MAX_EVENT_ORGANIZERS).toBe(EVENT_LIMITS.organizersMax)
  })
})
