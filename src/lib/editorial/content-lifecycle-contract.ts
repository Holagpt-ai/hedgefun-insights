/** Editorial draft lifecycle (R10 — no CMS activation). */

export const EDITORIAL_CONTENT_KINDS = [
  "market_recap",
  "significant_movement_summary",
  "catalyst_explainer",
  "educational_article",
  "earnings_preview",
  "newsletter_edition",
  "stocksist_tv_script",
  "social_draft",
] as const;

export type EditorialContentKind = (typeof EDITORIAL_CONTENT_KINDS)[number];

export const EDITORIAL_LIFECYCLE_STATES = [
  "draft",
  "review",
  "approved",
  "published",
  "archived",
] as const;

export type EditorialLifecycleState = (typeof EDITORIAL_LIFECYCLE_STATES)[number];

export type EditorialContentDraft = {
  kind: EditorialContentKind;
  state: EditorialLifecycleState;
  title: string;
  body: string;
  sourceAttribution: string[];
  evidenceTimestamps: string[];
  aiAssisted: boolean;
  requiresOwnerApproval: true;
};

export const EXTERNAL_EDITORIAL_PUBLISHING_ENABLED = false;