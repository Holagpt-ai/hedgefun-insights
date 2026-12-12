/** Provider-neutral delivery lifecycle (R10 — all external channels disabled). */

export const NOTIFICATION_DELIVERY_CHANNELS = [
  "in_app",
  "email",
  "browser_push",
  "sms",
] as const;

export type NotificationDeliveryChannel = (typeof NOTIFICATION_DELIVERY_CHANNELS)[number];

export type NotificationDeliveryState =
  | "persisted"
  | "available_in_app"
  | "presented"
  | "acknowledged"
  | "dismissed"
  | "delivery_failed";

export type NotificationChannelActivation = {
  channel: NotificationDeliveryChannel;
  enabled: false;
  reason: "owner_not_authorized" | "consent_required" | "provider_not_configured";
};

export const EXTERNAL_NOTIFICATION_CHANNELS_DISABLED: NotificationChannelActivation[] = [
  { channel: "email", enabled: false, reason: "owner_not_authorized" },
  { channel: "browser_push", enabled: false, reason: "consent_required" },
  { channel: "sms", enabled: false, reason: "provider_not_configured" },
];