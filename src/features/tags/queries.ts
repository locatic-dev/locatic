import { convexQuery } from '@convex-dev/react-query'

import { api } from '../../../convex/_generated/api'

export const TAG_PAGE_SIZE = 20

export const tagSummaryQueryOptions = (tag: string) =>
  convexQuery(api.tags.summary, { tag })

export const trendingTagsQueryOptions = (limit = 8) =>
  convexQuery(api.tags.trending, { limit })

export const tagSuggestionsQueryOptions = (prefix: string) =>
  convexQuery(api.tags.suggest, prefix ? { prefix, limit: 6 } : 'skip')
