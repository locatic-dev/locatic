import { describe, expect, it } from 'vitest'
import {
  toValidProjectTopic,
  toValidProjectTopics,
} from '@/features/projects/topic-list'

describe('toValidProjectTopics', () => {
  it('drops topics the server would reject', () => {
    expect(
      toValidProjectTopics([
        'React',
        '#react',
        '2024',
        '   ',
        'a'.repeat(51),
        'Machine Learning',
      ]),
    ).toEqual(['react', 'machine-learning'])
  })

  it('rejects a single invalid topic', () => {
    expect(toValidProjectTopic('#Hack-Week')).toBe('hack-week')
    expect(toValidProjectTopic('123')).toBeNull()
    expect(toValidProjectTopic('---')).toBeNull()
  })
})
