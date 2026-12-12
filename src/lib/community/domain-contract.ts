/** Dormant Community V1 domain (R10 — no public posting routes). */

export const COMMUNITY_DISCUSSION_CATEGORIES = [
  "trade_reviews",
  "market_setups",
  "watchlist_discussions",
] as const;

export type CommunityDiscussionCategory = (typeof COMMUNITY_DISCUSSION_CATEGORIES)[number];

export const COMMUNITY_MODERATION_STATES = [
  "draft",
  "pending_review",
  "approved",
  "rejected",
  "hidden",
  "removed",
] as const;

export type CommunityModerationState = (typeof COMMUNITY_MODERATION_STATES)[number];

export type CommunityPostDraft = {
  category: CommunityDiscussionCategory;
  authorUserId: string;
  title: string;
  body: string;
  symbols: string[];
  sourceUrls: string[];
  moderationState: CommunityModerationState;
};

export type CommunityModerationAction =
  | "approve"
  | "reject"
  | "hide"
  | "remove";

export const COMMUNITY_PUBLIC_POSTING_ENABLED = false;