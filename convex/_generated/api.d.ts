/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as cities from "../cities.js";
import type * as citiesSeed from "../citiesSeed.js";
import type * as cleanup from "../cleanup.js";
import type * as comments from "../comments.js";
import type * as conversations from "../conversations.js";
import type * as crons from "../crons.js";
import type * as developmentFixtureActions from "../developmentFixtureActions.js";
import type * as developmentFixtures from "../developmentFixtures.js";
import type * as emailCampaigns from "../emailCampaigns.js";
import type * as emailDigest from "../emailDigest.js";
import type * as emailMigrations from "../emailMigrations.js";
import type * as emailPreferences from "../emailPreferences.js";
import type * as emailRender from "../emailRender.js";
import type * as emailSchedule from "../emailSchedule.js";
import type * as emailSends from "../emailSends.js";
import type * as events from "../events.js";
import type * as explore from "../explore.js";
import type * as follows from "../follows.js";
import type * as github from "../github.js";
import type * as github_actions from "../github_actions.js";
import type * as home from "../home.js";
import type * as homeBackfill from "../homeBackfill.js";
import type * as http from "../http.js";
import type * as landing from "../landing.js";
import type * as lib_account_deletion from "../lib/account_deletion.js";
import type * as lib_account_purge from "../lib/account_purge.js";
import type * as lib_account_purge_erasure from "../lib/account_purge_erasure.js";
import type * as lib_activity from "../lib/activity.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_citySearch from "../lib/citySearch.js";
import type * as lib_cityStats from "../lib/cityStats.js";
import type * as lib_cleanup from "../lib/cleanup.js";
import type * as lib_clerk from "../lib/clerk.js";
import type * as lib_clerk_users from "../lib/clerk_users.js";
import type * as lib_constants from "../lib/constants.js";
import type * as lib_content_limits from "../lib/content_limits.js";
import type * as lib_conversation from "../lib/conversation.js";
import type * as lib_development_fixture_contracts from "../lib/development_fixture_contracts.js";
import type * as lib_development_fixture_data from "../lib/development_fixture_data.js";
import type * as lib_development_fixture_identities from "../lib/development_fixture_identities.js";
import type * as lib_discoverability from "../lib/discoverability.js";
import type * as lib_email_address from "../lib/email_address.js";
import type * as lib_email_admin from "../lib/email_admin.js";
import type * as lib_email_audience from "../lib/email_audience.js";
import type * as lib_email_campaigns from "../lib/email_campaigns.js";
import type * as lib_email_preferences from "../lib/email_preferences.js";
import type * as lib_email_provider from "../lib/email_provider.js";
import type * as lib_email_schedule from "../lib/email_schedule.js";
import type * as lib_email_send_status from "../lib/email_send_status.js";
import type * as lib_emails_community_update from "../lib/emails/community_update.js";
import type * as lib_emails_placeholders from "../lib/emails/placeholders.js";
import type * as lib_emails_render from "../lib/emails/render.js";
import type * as lib_events from "../lib/events.js";
import type * as lib_explore from "../lib/explore.js";
import type * as lib_geo from "../lib/geo.js";
import type * as lib_github from "../lib/github.js";
import type * as lib_github_identity from "../lib/github_identity.js";
import type * as lib_homeFeed from "../lib/homeFeed.js";
import type * as lib_lifecycle_owner_sync from "../lib/lifecycle_owner_sync.js";
import type * as lib_notifications from "../lib/notifications.js";
import type * as lib_post_counts from "../lib/post_counts.js";
import type * as lib_posts from "../lib/posts.js";
import type * as lib_privacy from "../lib/privacy.js";
import type * as lib_project_access from "../lib/project_access.js";
import type * as lib_project_contributor_sync from "../lib/project_contributor_sync.js";
import type * as lib_project_pins from "../lib/project_pins.js";
import type * as lib_project_previews from "../lib/project_previews.js";
import type * as lib_project_reactions from "../lib/project_reactions.js";
import type * as lib_project_route from "../lib/project_route.js";
import type * as lib_project_topics from "../lib/project_topics.js";
import type * as lib_pulse from "../lib/pulse.js";
import type * as lib_rate_limits from "../lib/rate_limits.js";
import type * as lib_reaction_config from "../lib/reaction_config.js";
import type * as lib_reactions from "../lib/reactions.js";
import type * as lib_readiness_audit from "../lib/readiness_audit.js";
import type * as lib_resend from "../lib/resend.js";
import type * as lib_seo_thresholds from "../lib/seo_thresholds.js";
import type * as lib_snapshots from "../lib/snapshots.js";
import type * as lib_topics from "../lib/topics.js";
import type * as lib_types from "../lib/types.js";
import type * as lib_unsubscribe_token from "../lib/unsubscribe_token.js";
import type * as lib_user_github_id_backfill from "../lib/user_github_id_backfill.js";
import type * as lib_validators from "../lib/validators.js";
import type * as lib_viewer from "../lib/viewer.js";
import type * as lib_visibility from "../lib/visibility.js";
import type * as lib_webhook_events from "../lib/webhook_events.js";
import type * as metrics from "../metrics.js";
import type * as notifications from "../notifications.js";
import type * as posts from "../posts.js";
import type * as projects from "../projects.js";
import type * as pulse from "../pulse.js";
import type * as reactionConfigSeed from "../reactionConfigSeed.js";
import type * as reactions from "../reactions.js";
import type * as sitemap from "../sitemap.js";
import type * as tags from "../tags.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  cities: typeof cities;
  citiesSeed: typeof citiesSeed;
  cleanup: typeof cleanup;
  comments: typeof comments;
  conversations: typeof conversations;
  crons: typeof crons;
  developmentFixtureActions: typeof developmentFixtureActions;
  developmentFixtures: typeof developmentFixtures;
  emailCampaigns: typeof emailCampaigns;
  emailDigest: typeof emailDigest;
  emailMigrations: typeof emailMigrations;
  emailPreferences: typeof emailPreferences;
  emailRender: typeof emailRender;
  emailSchedule: typeof emailSchedule;
  emailSends: typeof emailSends;
  events: typeof events;
  explore: typeof explore;
  follows: typeof follows;
  github: typeof github;
  github_actions: typeof github_actions;
  home: typeof home;
  homeBackfill: typeof homeBackfill;
  http: typeof http;
  landing: typeof landing;
  "lib/account_deletion": typeof lib_account_deletion;
  "lib/account_purge": typeof lib_account_purge;
  "lib/account_purge_erasure": typeof lib_account_purge_erasure;
  "lib/activity": typeof lib_activity;
  "lib/auth": typeof lib_auth;
  "lib/citySearch": typeof lib_citySearch;
  "lib/cityStats": typeof lib_cityStats;
  "lib/cleanup": typeof lib_cleanup;
  "lib/clerk": typeof lib_clerk;
  "lib/clerk_users": typeof lib_clerk_users;
  "lib/constants": typeof lib_constants;
  "lib/content_limits": typeof lib_content_limits;
  "lib/conversation": typeof lib_conversation;
  "lib/development_fixture_contracts": typeof lib_development_fixture_contracts;
  "lib/development_fixture_data": typeof lib_development_fixture_data;
  "lib/development_fixture_identities": typeof lib_development_fixture_identities;
  "lib/discoverability": typeof lib_discoverability;
  "lib/email_address": typeof lib_email_address;
  "lib/email_admin": typeof lib_email_admin;
  "lib/email_audience": typeof lib_email_audience;
  "lib/email_campaigns": typeof lib_email_campaigns;
  "lib/email_preferences": typeof lib_email_preferences;
  "lib/email_provider": typeof lib_email_provider;
  "lib/email_schedule": typeof lib_email_schedule;
  "lib/email_send_status": typeof lib_email_send_status;
  "lib/emails/community_update": typeof lib_emails_community_update;
  "lib/emails/placeholders": typeof lib_emails_placeholders;
  "lib/emails/render": typeof lib_emails_render;
  "lib/events": typeof lib_events;
  "lib/explore": typeof lib_explore;
  "lib/geo": typeof lib_geo;
  "lib/github": typeof lib_github;
  "lib/github_identity": typeof lib_github_identity;
  "lib/homeFeed": typeof lib_homeFeed;
  "lib/lifecycle_owner_sync": typeof lib_lifecycle_owner_sync;
  "lib/notifications": typeof lib_notifications;
  "lib/post_counts": typeof lib_post_counts;
  "lib/posts": typeof lib_posts;
  "lib/privacy": typeof lib_privacy;
  "lib/project_access": typeof lib_project_access;
  "lib/project_contributor_sync": typeof lib_project_contributor_sync;
  "lib/project_pins": typeof lib_project_pins;
  "lib/project_previews": typeof lib_project_previews;
  "lib/project_reactions": typeof lib_project_reactions;
  "lib/project_route": typeof lib_project_route;
  "lib/project_topics": typeof lib_project_topics;
  "lib/pulse": typeof lib_pulse;
  "lib/rate_limits": typeof lib_rate_limits;
  "lib/reaction_config": typeof lib_reaction_config;
  "lib/reactions": typeof lib_reactions;
  "lib/readiness_audit": typeof lib_readiness_audit;
  "lib/resend": typeof lib_resend;
  "lib/seo_thresholds": typeof lib_seo_thresholds;
  "lib/snapshots": typeof lib_snapshots;
  "lib/topics": typeof lib_topics;
  "lib/types": typeof lib_types;
  "lib/unsubscribe_token": typeof lib_unsubscribe_token;
  "lib/user_github_id_backfill": typeof lib_user_github_id_backfill;
  "lib/validators": typeof lib_validators;
  "lib/viewer": typeof lib_viewer;
  "lib/visibility": typeof lib_visibility;
  "lib/webhook_events": typeof lib_webhook_events;
  metrics: typeof metrics;
  notifications: typeof notifications;
  posts: typeof posts;
  projects: typeof projects;
  pulse: typeof pulse;
  reactionConfigSeed: typeof reactionConfigSeed;
  reactions: typeof reactions;
  sitemap: typeof sitemap;
  tags: typeof tags;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
  resend: import("@convex-dev/resend/_generated/component.js").ComponentApi<"resend">;
};
