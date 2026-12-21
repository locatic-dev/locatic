import { defineSchema, defineTable } from 'convex/server'
import {
  fixtureIdentitiesValidator,
  fixtureManifestValidator,
} from './lib/development_fixture_contracts'
import { v } from 'convex/values'
import {
  actorSnapshotValidator,
  buildStatusValidator,
  cityReferenceValidator,
  commentTargetSnapshotValidator,
  commentTargetTypeValidator,
  commitFrequencyValidator,
  contributorSyncCadenceValidator,
  eventTypeValidator,
  feedReasonValidator,
  githubSyncStatusValidator,
  githubSyncTypeValidator,
  githubTokenStatusValidator,
  homeFeedGroupKindValidator,
  homeFeedRowKindValidator,
  homeFeedTargetValidator,
  notificationTypeValidator,
  notificationTargetValidator,
  optionalStringValidator,
  optionalTimestampValidator,
  ownerSnapshotValidator,
  postAuthorRoleValidator,
  postSnapshotValidator,
  profileVisibilityValidator,
  projectSnapshotValidator,
  pulseScopeTypeValidator,
  pulseSortValidator,
  pulseTimeWindowValidator,
  reactionTargetTypeValidator,
  reportReasonValidator,
  reportStatusValidator,
  socialLinksValidator,
  tabVisibilityValidator,
  cityVisibilityValidator,
  emailCampaignAudienceValidator,
  emailCampaignContentValidator,
  emailCampaignScheduledValidator,
  emailCampaignSentValidator,
  emailCampaignStateValidator,
  emailCategoryValidator,
  emailPreferenceSourceValidator,
  emailSendStatusValidator,
  eventKindValidator,
  eventLateSubmissionsValidator,
  eventLinkValidator,
  eventModeValidator,
} from './lib/validators'

export default defineSchema({
  // Internal tooling for an explicitly pinned disposable development project.
  // No ordinary app endpoint reads/writes this table.
  development_fixture_state: defineTable({
    generation: v.number(),
    stage: v.number(),
    cursor: v.union(v.string(), v.null()),
    status: v.union(v.literal('resetting'), v.literal('ready')),
    requestKey: v.string(),
    target: v.string(),
    identities: fixtureIdentitiesValidator,
    preparedAt: v.union(v.number(), v.null()),
    manifest: v.union(fixtureManifestValidator, v.null()),
  }),
  github_tokens: defineTable({
    userId: v.id('users'),
    tokenStatus: githubTokenStatusValidator,
    scopes: v.array(v.string()),
    lastUsedAt: optionalTimestampValidator,
    lastValidatedAt: optionalTimestampValidator,
    lastError: optionalStringValidator,
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index('by_user_id', ['userId']),

  cities: defineTable({
    slug: v.string(),
    name: v.string(),
    displayName: v.string(),
    normalizedName: v.string(),
    region: optionalStringValidator,
    country: v.string(),
    countryCode: v.string(),
    location: v.object({
      lat: v.number(),
      lng: v.number(),
    }),
    address: optionalStringValidator,
    aliases: v.array(v.string()),
    timezone: optionalStringValidator,
    searchText: v.string(),
    isActive: v.boolean(),
    // City counters, maintained on write through
    // convex/lib/cityStats.ts. Optional so catalogue rows without counts
    // validate; readers treat a missing value as zero.
    stats: v.optional(
      v.object({
        builderCount: v.number(),
        projectCount: v.number(),
        lastActivityAt: v.union(v.number(), v.null()),
        // Start time of the recount run that last set these values exactly.
        recountedAt: v.optional(v.number()),
      }),
    ),
    // Coarse location cell for nearby city lookups (
    // `getActivityCellKey` in convex/lib/geo.ts). Set only while the city's
    // `stats.builderCount` or `stats.projectCount` is above zero and removed when both
    // are zero, so `by_activity_cell` holds active cities only and the
    // lookup never scans the catalogue. Maintained with the counters in
    // convex/lib/cityStats.ts.
    activityCell: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('by_slug', ['slug'])
    .index('by_name', ['name'])
    .index('by_country_name', ['countryCode', 'name'])
    // Prefix range for city search (convex/lib/citySearch.ts).
    .index('by_active_normalized_name', ['isActive', 'normalizedName'])
    // Active cities by coarse cell.
    .index('by_activity_cell', ['activityCell'])
    .searchIndex('search_text', {
      searchField: 'searchText',
      filterFields: ['isActive', 'countryCode'],
    }),

  users: defineTable({
    clerkId: v.string(),
    email: v.string(),
    github: v.object({
      id: v.union(v.number(), v.null()),
      username: v.string(),
    }),
    profile: v.object({
      displayName: v.string(),
      fullName: optionalStringValidator,
      avatarUrl: v.string(),
      bio: v.string(),
      cityId: cityReferenceValidator,
      buildStatus: buildStatusValidator,
      primaryLanguages: v.array(v.string()),
      socialLinks: socialLinksValidator,
    }),
    pinnedProfileProjectIds: v.array(v.id('projects')),
    onboardingSelectedOwnedProjectIds: v.array(v.id('projects')),
    unreadMessagesCount: v.number(),
    stats: v.object({
      followersCount: v.number(),
      followingCount: v.number(),
      projectsCount: v.number(),
      postsCount: v.optional(v.number()),
      contributionsCount: v.number(),
      commentsCount: v.number(),
      likedCount: v.number(),
      lastPublicActivityAt: v.optional(v.number()),
    }),
    exploreConfig: v.object({
      cityIds: v.array(v.id('cities')),
      stackPrefs: v.array(v.string()),
    }),
    appearInExplore: v.boolean(),
    discoverability: v.object({
      searchText: v.string(),
    }),
    privacy: v.object({
      profileVisibility: profileVisibilityValidator,
      followGraphVisibility: tabVisibilityValidator,
      commentHistoryVisibility: tabVisibilityValidator,
      likedProjectsVisibility: tabVisibilityValidator,
      contributionsVisibility: v.optional(tabVisibilityValidator),
      cityVisibility: cityVisibilityValidator,
      appearInPulse: v.boolean(),
    }),
    notificationPrefs: v.object({
      projectLikes: v.boolean(),
      updateLikes: v.boolean(),
      comments: v.boolean(),
      commentReplies: v.boolean(),
      newFollowers: v.boolean(),
      dms: v.boolean(),
      weeklyDigest: v.boolean(),
      contributorRecognized: v.boolean(),
      // Read as `?? true` until the backfill runs; then required.
      productUpdates: v.optional(v.boolean()),
    }),
    // From Clerk's primary address; optional until the backfill runs.
    emailVerified: v.optional(v.boolean()),
    // Set when the primary address changes; bounces before it are ignored.
    emailChangedAt: v.optional(v.number()),
    // Deprecated: PR #32's subscription state, which development data may
    // still hold. Nothing reads or writes it; emailMigrations
    // .clearLegacyEmailSubscription removes it, then the field goes in the
    // same change that makes emailVerified and productUpdates required.
    emailSubscription: v.optional(v.any()),
    githubContributions: v.optional(
      v.object({
        totalContributions: v.number(),
        weeks: v.array(
          v.object({
            days: v.array(
              v.object({
                date: v.string(),
                count: v.number(),
              }),
            ),
          }),
        ),
        syncedAt: v.number(),
      }),
    ),
    githubLastSyncedAt: optionalTimestampValidator,
    onboardingCompletedAt: optionalTimestampValidator,
    createdAt: v.number(),
    updatedAt: v.number(),
    deactivatedAt: optionalTimestampValidator,
    deletedAt: optionalTimestampValidator,
    purgeAfter: v.optional(optionalTimestampValidator),
    purgedAt: v.optional(optionalTimestampValidator),
    deletionPreviousAppearInExplore: v.optional(v.boolean()),
    // Null records an active account; absent means a deletion requested
    // before this field existed.
    deletionPreviousDeactivatedAt: v.optional(optionalTimestampValidator),
    lifecycleOwnerSync: v.optional(
      v.object({
        generation: v.number(),
        stage: v.number(),
        cursor: optionalStringValidator,
      }),
    ),
    purgeProgress: v.optional(
      v.object({
        stage: v.number(),
        cursor: optionalStringValidator,
        // Legacy single-query stages only; see PURGE_QUERY_VERSION.
        accountIndexed: v.optional(v.boolean()),
        queryVersion: v.optional(v.number()),
        phase: v.optional(v.number()),
        targetCursor: v.optional(optionalStringValidator),
        targetQueue: v.optional(v.array(v.string())),
        // Claim token: only the continuation scheduled with this step runs.
        step: v.optional(v.number()),
      }),
    ),
  })
    .index('by_clerk_id', ['clerkId'])
    .index('by_github_id', ['github.id'])
    .index('by_github_username', ['github.username'])
    .index('by_city_id', ['profile.cityId'])
    .index('by_city_explore_rank', [
      'profile.cityId',
      'appearInExplore',
      'deletedAt',
      'deactivatedAt',
      'stats.followersCount',
    ])
    .index('by_city_public_activity', [
      'appearInExplore',
      'profile.cityId',
      'stats.lastPublicActivityAt',
    ])
    .index('by_public_activity', [
      'appearInExplore',
      'stats.lastPublicActivityAt',
    ])
    .index('by_created_at', ['createdAt'])
    .index('by_purge_after', ['purgeAfter'])
    .searchIndex('search_identity', {
      searchField: 'discoverability.searchText',
      filterFields: ['appearInExplore', 'deletedAt', 'deactivatedAt'],
    }),

  webhook_events: defineTable({
    source: v.string(),
    eventId: v.string(),
    eventType: v.string(),
    status: v.union(
      v.literal('processing'),
      v.literal('processed'),
      v.literal('ignored'),
      v.literal('failed'),
    ),
    receivedAt: v.number(),
    processedAt: optionalTimestampValidator,
    error: optionalStringValidator,
  })
    .index('by_source_event', ['source', 'eventId'])
    .index('by_status_received', ['status', 'receivedAt']),

  email_campaigns: defineTable({
    title: v.string(),
    subject: v.string(),
    preheader: v.string(),
    revision: v.number(),
    templateVersion: v.number(),
    state: emailCampaignStateValidator,
    content: emailCampaignContentValidator,
    preparationDiagnostics: v.array(v.string()),
    // Who it goes to; missing means everyone in the campaign's category.
    audience: v.optional(emailCampaignAudienceValidator),
    // Only while `state` is 'scheduled'.
    scheduled: v.optional(emailCampaignScheduledValidator),
    // Set once when sending starts: the exact artifact sent, and enqueue
    // progress.
    sent: v.optional(emailCampaignSentValidator),
    createdBy: v.id('users'),
    updatedBy: v.id('users'),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('by_updated_at', ['updatedAt'])
    .index('by_state_and_updated_at', ['state', 'updatedAt'])
    .index('by_content_kind_and_period_key', [
      'content.kind',
      'content.periodKey',
    ]),

  email_sends: defineTable({
    campaignId: v.id('email_campaigns'),
    userId: v.id('users'),
    // The campaign's category, so an opt-out cancels only that category.
    category: emailCategoryValidator,
    // The address it went to, kept for the send log. Optional for sends
    // made before it was recorded; purged with the account.
    to: v.optional(v.string()),
    emailId: v.string(),
    status: emailSendStatusValidator,
    errorMessage: v.optional(v.string()),
    // Set by the first complaint for this send, whatever its status was.
    complaintHandledAt: v.optional(v.number()),
    // When reconciliation next checks this row. Cleared when the row becomes
    // final, and at its first check past the reconciliation window
    // (emailSends.reconcileSends).
    nextReconcileAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('by_campaign_and_user', ['campaignId', 'userId'])
    .index('by_campaign_and_status', ['campaignId', 'status'])
    .index('by_email_id', ['emailId'])
    .index('by_created_at', ['createdAt'])
    .index('by_status_and_created_at', ['status', 'createdAt'])
    .index('by_user_and_status_and_created_at', [
      'userId',
      'status',
      'createdAt',
    ])
    .index('by_user_and_category_and_status_and_created_at', [
      'userId',
      'category',
      'status',
      'createdAt',
    ])
    .index('by_status_and_next_reconcile_at', ['status', 'nextReconcileAt'])
    .index('by_user_and_complaint_handled_at', [
      'userId',
      'complaintHandledAt',
    ]),

  email_preference_changes: defineTable({
    userId: v.id('users'),
    category: emailCategoryValidator,
    subscribed: v.boolean(),
    source: emailPreferenceSourceValidator,
    changedAt: v.number(),
  }).index('by_user_and_changed_at', ['userId', 'changedAt']),

  email_digest_config: defineTable({
    key: v.literal('fortnightly'),
    anchorAt: v.number(),
    enabled: v.boolean(),
    updatedBy: v.id('users'),
    updatedAt: v.number(),
  }).index('by_key', ['key']),

  projects: defineTable({
    ownerId: v.id('users'),
    github: v.object({
      repoId: v.number(),
      fullName: v.string(),
      ownerLogin: v.string(),
      ownerLoginKey: v.string(),
      name: v.string(),
      nameKey: v.string(),
      description: optionalStringValidator,
      githubUrl: v.string(),
      projectUrl: optionalStringValidator,
      primaryLanguage: optionalStringValidator,
      languages: v.array(
        v.object({
          name: v.string(),
          bytes: v.number(),
        }),
      ),
      topics: v.array(v.string()),
      stargazersCount: v.number(),
      lastCommitAt: v.number(),
      lastMetadataSyncedAt: optionalTimestampValidator,
      lastMetadataSyncAttemptedAt: v.optional(optionalTimestampValidator),
      commitFrequency: commitFrequencyValidator,
      readmePreview: optionalStringValidator,
      readmeAssetBaseUrl: optionalStringValidator,
      readmeAssetRootUrl: optionalStringValidator,
      readmeLinkBaseUrl: optionalStringValidator,
      readmeLinkRootUrl: optionalStringValidator,
    }),
    locatic: v.object({
      isVisible: v.boolean(),
      tags: v.array(v.string()),
      likesCount: v.number(),
      reactionCounts: v.optional(v.record(v.string(), v.number())),
      commentsCount: v.number(),
      postsCount: v.optional(v.number()),
      topicsEditedAt: v.optional(v.number()),
      // Optional while the one-off activity backfill upgrades existing rows.
      lastPublicActivityAt: v.optional(v.number()),
    }),
    exploreOwner: v.object({
      cityId: cityReferenceValidator,
      appearInExplore: v.boolean(),
      isActive: v.boolean(),
      isEligible: v.boolean(),
    }),
    ownerSnapshot: ownerSnapshotValidator,
    topContributorsSnapshot: v.array(
      v.object({
        userId: v.id('users'),
        displayName: v.string(),
        avatarUrl: v.string(),
        commitCount: v.number(),
      }),
    ),
    contributorStats: v.object({
      matchedCount: v.number(),
      lastSyncedAt: optionalTimestampValidator,
      lastSyncAttemptedAt: v.optional(optionalTimestampValidator),
      syncCadence: contributorSyncCadenceValidator,
    }),
    addedToLocaticAt: v.number(),
    updatedAt: v.number(),
  })
    .index('by_github_repo_id', ['github.repoId'])
    .index('by_full_name', ['github.fullName'])
    .index('by_github_route_visible', [
      'github.ownerLoginKey',
      'github.nameKey',
      'locatic.isVisible',
    ])
    .index('by_visible_added', ['locatic.isVisible', 'addedToLocaticAt'])
    .index('by_visible_metadata_synced', [
      'locatic.isVisible',
      'github.lastMetadataSyncedAt',
    ])
    .index('by_visible_metadata_attempted', [
      'locatic.isVisible',
      'github.lastMetadataSyncAttemptedAt',
    ])
    .index('by_visible_contributor_sync_attempted', [
      'locatic.isVisible',
      'contributorStats.lastSyncAttemptedAt',
    ])
    .index('by_owner', ['ownerId'])
    .index('by_owner_visible', ['ownerId', 'locatic.isVisible'])
    .index('by_owner_visible_activity', [
      'ownerId',
      'locatic.isVisible',
      'locatic.lastPublicActivityAt',
    ])
    .index('by_explore_eligible_added', [
      'exploreOwner.isEligible',
      'addedToLocaticAt',
    ])
    .index('by_explore_eligible_activity', [
      'exploreOwner.isEligible',
      'locatic.lastPublicActivityAt',
    ])
    // The email digest's project picker searches repository names.
    .searchIndex('search_name', {
      searchField: 'github.name',
      filterFields: ['exploreOwner.isEligible'],
    })
    .index('by_explore_eligible_last_commit', [
      'exploreOwner.isEligible',
      'github.lastCommitAt',
    ])
    .index('by_explore_eligible_likes', [
      'exploreOwner.isEligible',
      'locatic.likesCount',
    ])
    .index('by_explore_eligible_comments', [
      'exploreOwner.isEligible',
      'locatic.commentsCount',
    ])
    .index('by_explore_eligible_stars', [
      'exploreOwner.isEligible',
      'github.stargazersCount',
    ])
    .index('by_explore_city_added', [
      'exploreOwner.cityId',
      'exploreOwner.isEligible',
      'addedToLocaticAt',
    ])
    .index('by_explore_city_last_commit', [
      'exploreOwner.cityId',
      'exploreOwner.isEligible',
      'github.lastCommitAt',
    ])
    .index('by_explore_city_likes', [
      'exploreOwner.cityId',
      'exploreOwner.isEligible',
      'locatic.likesCount',
    ])
    .index('by_explore_city_comments', [
      'exploreOwner.cityId',
      'exploreOwner.isEligible',
      'locatic.commentsCount',
    ])
    .index('by_explore_city_stars', [
      'exploreOwner.cityId',
      'exploreOwner.isEligible',
      'github.stargazersCount',
    ])
    .index('by_city_likes', ['ownerSnapshot.cityId', 'locatic.likesCount'])
    .index('by_city_comments', [
      'ownerSnapshot.cityId',
      'locatic.commentsCount',
    ])
    .index('by_city_added', ['ownerSnapshot.cityId', 'addedToLocaticAt'])
    .index('by_city_last_commit', [
      'ownerSnapshot.cityId',
      'github.lastCommitAt',
    ])
    .index('by_sync_due', [
      'contributorStats.syncCadence',
      'contributorStats.lastSyncedAt',
    ]),

  // One row per (visible project, topic): the index behind #tag pages and
  // tag search. Eligibility, city and ranking are read from the live project
  // and owner, so only topic membership is stored here. See lib/project_topics.ts.
  project_topics: defineTable({
    projectId: v.id('projects'),
    // A project's owner never changes, so trending can count distinct
    // builders without loading project rows.
    ownerId: v.id('users'),
    topic: v.string(),
    addedAt: v.number(),
  })
    .index('by_project', ['projectId', 'topic'])
    .index('by_topic_added', ['topic', 'addedAt'])
    .index('by_added', ['addedAt']),

  // Per-topic counters for autocomplete and trending. `trendScore` is
  // recomputed hourly by `tags.refreshTrending`; 0 means not trending.
  topics: defineTable({
    topic: v.string(),
    projectCount: v.number(),
    lastUsedAt: v.number(),
    recentCount: v.number(),
    trendScore: v.number(),
  })
    .index('by_topic', ['topic'])
    .index('by_trend', ['trendScore'])
    .index('by_count', ['projectCount']),

  // Build events (hackathons, build weekends, ship weeks, demo days). Anyone
  // with public work can create one; it stays unlisted until real builders
  // use it (see lib/events.ts for the listing and hiding rules).
  events: defineTable({
    slug: v.string(),
    name: v.string(),
    description: v.string(),
    tag: v.string(),
    kind: eventKindValidator,
    mode: eventModeValidator,
    cityId: cityReferenceValidator,
    startsAt: v.number(),
    endsAt: v.number(),
    submissionDeadline: v.number(),
    lateSubmissions: eventLateSubmissionsValidator,
    links: v.array(eventLinkValidator),
    createdBy: v.id('users'),
    submissionCount: v.number(),
    submitterCount: v.number(),
    participantCount: v.number(),
    activeParticipantCount: v.number(),
    // Legacy: written only by the removed event reports. Nothing reads them;
    // optional so rows created before the removal still validate.
    reportCount: v.optional(v.number()),
    hiddenAt: v.optional(optionalTimestampValidator),
    // Listed events appear in /events and Explore; unlisted ones work by link.
    isListed: v.boolean(),
    listedAt: optionalTimestampValidator,
    deletedAt: optionalTimestampValidator,
    // Set by `events.purgeInactive` once a builder outside the organizers
    // has submitted; cleared when a submission or organizer change could
    // take that away, so the next run checks again.
    retainedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('by_slug', ['slug'])
    .index('by_tag', ['tag'])
    .index('by_created_by', ['createdBy'])
    .index('by_listed_ends', ['isListed', 'endsAt'])
    .index('by_listed_starts', ['isListed', 'startsAt'])
    // Inactive-event purge: not yet retained, deadline long past.
    .index('by_retained_deadline', ['retainedAt', 'submissionDeadline']),

  event_organizers: defineTable({
    eventId: v.id('events'),
    userId: v.id('users'),
    addedAt: v.number(),
  })
    .index('by_event', ['eventId', 'addedAt'])
    .index('by_event_user', ['eventId', 'userId'])
    .index('by_user', ['userId']),

  event_participants: defineTable({
    eventId: v.id('events'),
    userId: v.id('users'),
    joinedAt: v.number(),
    // Whether the participant had public work when joining; only these
    // count toward `activeParticipantCount` and the listing threshold.
    hasPublicWork: v.boolean(),
  })
    .index('by_event_joined', ['eventId', 'joinedAt'])
    .index('by_event_user', ['eventId', 'userId'])
    .index('by_user', ['userId']),

  event_submissions: defineTable({
    eventId: v.id('events'),
    projectId: v.id('projects'),
    submittedBy: v.id('users'),
    submittedAt: v.number(),
    // Head of the default branch when submitted, recorded by a scheduled
    // action; null until it lands or when GitHub could not be read.
    commitSha: optionalStringValidator,
    isLate: v.boolean(),
  })
    .index('by_event_submitted', ['eventId', 'submittedAt'])
    .index('by_event_project', ['eventId', 'projectId'])
    .index('by_event_submitter', ['eventId', 'submittedBy'])
    .index('by_project', ['projectId'])
    .index('by_submitter', ['submittedBy']),

  project_contributors: defineTable({
    projectId: v.id('projects'),
    userId: v.id('users'),
    githubId: v.number(),
    githubUsername: v.string(),
    commitCount: v.number(),
    role: v.literal('contributor'),
    isActive: v.boolean(),
    firstMatchedAt: v.number(),
    lastConfirmedAt: v.number(),
    userSnapshot: v.object({
      displayName: v.string(),
      avatarUrl: v.string(),
    }),
  })
    .index('by_project', ['projectId'])
    .index('by_user', ['userId'])
    .index('by_user_active_confirmed', [
      'userId',
      'isActive',
      'lastConfirmedAt',
    ])
    .index('by_project_user', ['projectId', 'userId'])
    .index('by_github_id', ['githubId']),

  project_releases: defineTable({
    projectId: v.id('projects'),
    githubReleaseId: v.number(),
    tagName: v.string(),
    name: optionalStringValidator,
    body: optionalStringValidator,
    htmlUrl: v.string(),
    isDraft: v.boolean(),
    isPrerelease: v.boolean(),
    publishedAt: optionalTimestampValidator,
    createdAt: v.number(),
    updatedAt: v.number(),
    importedAt: v.number(),
  })
    .index('by_project_published', ['projectId', 'publishedAt'])
    .index('by_project_release', ['projectId', 'githubReleaseId'])
    // Newest releases across projects, for the landing activity.
    .index('by_published', ['publishedAt']),

  saved_projects: defineTable({
    userId: v.id('users'),
    projectId: v.id('projects'),
    createdAt: v.number(),
  })
    .index('by_user_created', ['userId', 'createdAt'])
    .index('by_user_project', ['userId', 'projectId'])
    .index('by_project', ['projectId']),

  posts: defineTable({
    projectId: v.id('projects'),
    ownerId: v.id('users'),
    actorId: v.id('users'),
    authorRole: postAuthorRoleValidator,
    body: v.string(),
    searchText: v.optional(v.string()),
    reactionCounts: v.record(v.string(), v.number()),
    commentsCount: v.number(),
    projectCityId: cityReferenceValidator,
    projectTopics: v.array(v.string()),
    actorSnapshot: actorSnapshotValidator,
    projectSnapshot: v.object({
      name: v.string(),
      fullName: v.string(),
      ownerLogin: v.string(),
      primaryLanguage: optionalStringValidator,
      languages: v.array(
        v.object({
          name: v.string(),
          bytes: v.number(),
        }),
      ),
    }),
    createdAt: v.number(),
    updatedAt: v.number(),
    // Absent on legacy posts: engagement timestamps cannot establish a body edit.
    editedAt: v.optional(v.number()),
    deletedAt: optionalTimestampValidator,
  })
    .index('by_project_deleted_created', [
      'projectId',
      'deletedAt',
      'createdAt',
    ])
    .index('by_actor_deleted_created', ['actorId', 'deletedAt', 'createdAt'])
    .index('by_owner_deleted_created', ['ownerId', 'deletedAt', 'createdAt'])
    .index('by_city_deleted_created', [
      'projectCityId',
      'deletedAt',
      'createdAt',
    ])
    .index('by_deleted_created', ['deletedAt', 'createdAt'])
    .searchIndex('search_body', {
      searchField: 'body',
      filterFields: ['deletedAt', 'projectCityId'],
    })
    .searchIndex('search_text', {
      searchField: 'searchText',
      filterFields: ['deletedAt', 'projectCityId'],
    }),

  reaction_config: defineTable({
    key: v.optional(v.string()),
    label: v.string(),
    emoji: v.string(),
    // Legacy storage field accepted only so existing rows can be replaced by
    // the emoji-only seed migration before a later strict schema cleanup.
    icon: v.optional(v.string()),
    color: v.optional(v.string()),
    targetTypes: v.array(reactionTargetTypeValidator),
    isActive: v.boolean(),
    sortOrder: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('by_key', ['key'])
    .index('by_sort_order', ['sortOrder']),

  reactions: defineTable({
    userId: v.id('users'),
    targetType: reactionTargetTypeValidator,
    targetId: v.string(),
    reactionType: v.string(),
    createdAt: v.number(),
  })
    .index('by_target', ['targetType', 'targetId'])
    .index('by_target_reaction_created', [
      'targetType',
      'targetId',
      'reactionType',
      'createdAt',
    ])
    .index('by_user', ['userId'])
    .index('by_user_target_type', ['userId', 'targetType', 'reactionType'])
    .index('by_user_target_type_id', ['userId', 'targetType', 'targetId'])
    .index('by_user_target_type_id_reaction', [
      'userId',
      'targetType',
      'targetId',
      'reactionType',
    ]),

  comments: defineTable({
    targetType: commentTargetTypeValidator,
    targetId: v.string(),
    authorId: v.id('users'),
    parentId: v.union(v.id('comments'), v.null()),
    content: v.string(),
    replyCount: v.number(),
    likesCount: v.number(),
    reactionCounts: v.optional(v.record(v.string(), v.number())),
    isDeleted: v.boolean(),
    authorSnapshot: actorSnapshotValidator,
    targetSnapshot: commentTargetSnapshotValidator,
    createdAt: v.number(),
  })
    .index('by_target_parent', ['targetId', 'parentId'])
    .index('by_target_parent_created', ['targetId', 'parentId', 'createdAt'])
    .index('by_target_type_parent_created', [
      'targetType',
      'targetId',
      'parentId',
      'createdAt',
    ])
    .index('by_target_type_parent_likes', [
      'targetType',
      'targetId',
      'parentId',
      'likesCount',
    ])
    .index('by_target_created', ['targetId', 'createdAt'])
    .index('by_target_likes', ['targetId', 'likesCount'])
    .index('by_author', ['authorId'])
    .index('by_created_at', ['createdAt']),

  follows: defineTable({
    followerId: v.id('users'),
    followingId: v.id('users'),
    createdAt: v.number(),
  })
    .index('by_follower', ['followerId'])
    .index('by_following', ['followingId'])
    .index('by_pair', ['followerId', 'followingId']),

  activity_events: defineTable({
    actorId: v.id('users'),
    eventType: eventTypeValidator,
    projectId: v.optional(v.union(v.id('projects'), v.null())),
    postId: v.optional(v.union(v.id('posts'), v.null())),
    commentId: v.union(v.id('comments'), v.null()),
    actorSnapshot: actorSnapshotValidator,
    projectSnapshot: v.optional(v.union(projectSnapshotValidator, v.null())),
    postSnapshot: v.optional(postSnapshotValidator),
    target: v.optional(homeFeedTargetValidator),
    createdAt: v.number(),
  })
    .index('by_actor', ['actorId'])
    .index('by_actor_created_at', ['actorId', 'createdAt'])
    .index('by_project_event', ['projectId', 'eventType'])
    .index('by_created_at', ['createdAt']),

  home_feed_items: defineTable({
    userId: v.id('users'),
    sourceEventId: v.id('activity_events'),
    dedupeKey: v.string(),
    reason: feedReasonValidator,
    priority: v.union(v.literal(1), v.literal(2), v.literal(3)),
    actorId: v.id('users'),
    eventType: eventTypeValidator,
    projectId: v.optional(v.union(v.id('projects'), v.null())),
    postId: v.optional(v.union(v.id('posts'), v.null())),
    actorSnapshot: actorSnapshotValidator,
    projectSnapshot: v.optional(v.union(projectSnapshotValidator, v.null())),
    postSnapshot: v.optional(postSnapshotValidator),
    rowKind: v.optional(homeFeedRowKindValidator),
    groupKey: v.optional(v.string()),
    groupKind: v.optional(homeFeedGroupKindValidator),
    eventCount: v.optional(v.number()),
    firstEventAt: v.optional(v.number()),
    latestEventAt: v.optional(v.number()),
    sourceEventIds: v.optional(v.array(v.id('activity_events'))),
    previewTargets: v.optional(v.array(homeFeedTargetValidator)),
    target: v.optional(homeFeedTargetValidator),
    createdAt: v.number(),
  })
    .index('by_user_priority', ['userId', 'priority'])
    .index('by_user_created', ['userId', 'createdAt'])
    .index('by_created_at', ['createdAt'])
    .index('by_actor_created', ['actorId', 'createdAt'])
    .index('by_user_actor_created', ['userId', 'actorId', 'createdAt'])
    .index('by_user_dedupe', ['userId', 'dedupeKey'])
    .index('by_user_group_key', ['userId', 'groupKey']),

  conversations: defineTable({
    messageSequence: v.optional(v.number()),
    readWatermarks: v.optional(
      v.record(
        v.string(),
        v.object({ sequence: v.number(), readAt: v.number() }),
      ),
    ),
    conversationKey: v.string(),
    participantLowId: v.id('users'),
    participantHighId: v.id('users'),
    lastMessage: v.object({
      content: v.string(),
      senderId: v.id('users'),
      sentAt: v.number(),
    }),
    unreadCounts: v.record(v.string(), v.number()),
    isRequest: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('by_conversation_key', ['conversationKey'])
    .index('by_participant_low_updated', ['participantLowId', 'updatedAt'])
    .index('by_participant_high_updated', ['participantHighId', 'updatedAt']),

  messages: defineTable({
    sequence: v.optional(v.number()),
    conversationId: v.id('conversations'),
    senderId: v.id('users'),
    content: v.string(),
    readAt: optionalTimestampValidator,
    createdAt: v.number(),
  })
    .index('by_conversation', ['conversationId'])
    .index('by_conversation_created', ['conversationId', 'createdAt'])
    .index('by_sender_created', ['senderId', 'createdAt']),

  notifications: defineTable({
    recipientId: v.id('users'),
    actorId: v.id('users'),
    type: notificationTypeValidator,
    projectId: v.union(v.id('projects'), v.null()),
    postId: v.optional(v.union(v.id('posts'), v.null())),
    commentId: v.union(v.id('comments'), v.null()),
    actorSnapshot: v.object({
      displayName: v.string(),
      avatarUrl: v.string(),
    }),
    projectName: optionalStringValidator,
    target: v.optional(notificationTargetValidator),
    isRead: v.boolean(),
    createdAt: v.number(),
  })
    .index('by_recipient_read_created', ['recipientId', 'isRead', 'createdAt'])
    .index('by_recipient_created', ['recipientId', 'createdAt'])
    .index('by_actor_created', ['actorId', 'createdAt'])
    .index('by_read_created', ['isRead', 'createdAt'])
    .index('by_created_at', ['createdAt']),

  github_sync_log: defineTable({
    userId: v.id('users'),
    syncType: githubSyncTypeValidator,
    reposFetched: v.number(),
    reposNew: v.number(),
    reposUpdated: v.number(),
    status: githubSyncStatusValidator,
    error: optionalStringValidator,
    githubRateLimitRemaining: v.union(v.number(), v.null()),
    syncedAt: v.number(),
  }).index('by_user_synced_at', ['userId', 'syncedAt']),

  contributor_sync_config: defineTable({
    cadences: v.object({
      dailyIntervalHours: v.number(),
      weeklyIntervalHours: v.number(),
      monthlyIntervalHours: v.number(),
    }),
    maxContributorsFetched: v.number(),
    maxTopContributorsStored: v.number(),
    lastRunAt: optionalTimestampValidator,
    updatedAt: v.number(),
  }),

  explore_history: defineTable({
    userId: v.id('users'),
    projectId: v.id('projects'),
    firstSeenAt: v.number(),
    lastSeenAt: v.number(),
    dismissedAt: optionalTimestampValidator,
    likedAt: optionalTimestampValidator,
  })
    .index('by_user_project', ['userId', 'projectId'])
    .index('by_user_last_seen', ['userId', 'lastSeenAt'])
    .index('by_user_dismissed', ['userId', 'dismissedAt'])
    .index('by_project', ['projectId']),

  explore_post_history: defineTable({
    userId: v.id('users'),
    postId: v.id('posts'),
    firstSeenAt: v.number(),
    lastSeenAt: v.number(),
    dismissedAt: optionalTimestampValidator,
  })
    .index('by_user_post', ['userId', 'postId'])
    .index('by_user_dismissed', ['userId', 'dismissedAt'])
    .index('by_post', ['postId']),

  pulse_snapshots: defineTable({
    scopeType: pulseScopeTypeValidator,
    scopeId: optionalStringValidator,
    timeWindow: pulseTimeWindowValidator,
    sort: pulseSortValidator,
    rank: v.number(),
    score: v.number(),
    projectId: v.string(),
    projectSnapshot: projectSnapshotValidator,
    computedAt: v.number(),
  })
    .index('by_scope_window_sort_rank', [
      'scopeType',
      'scopeId',
      'timeWindow',
      'sort',
      'rank',
    ])
    .index('by_computed_at', ['computedAt']),

  reports: defineTable({
    reporterId: v.id('users'),
    targetType: v.literal('comment'),
    targetId: v.id('comments'),
    reason: reportReasonValidator,
    details: optionalStringValidator,
    status: reportStatusValidator,
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('by_target', ['targetType', 'targetId'])
    .index('by_reporter', ['reporterId'])
    .index('by_status', ['status']),

  // Daily product counters: one row per UTC day and key,
  // written by convex/metrics.ts. Aggregates only; no user ids, no per-view
  // writes. See docs/metrics.md.
  metrics_daily: defineTable({
    day: v.string(),
    key: v.string(),
    count: v.number(),
  }).index('by_day_key', ['day', 'key']),
})
