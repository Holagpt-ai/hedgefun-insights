import type { BrokerOrder } from "@/lib/execution/broker/types";
import type { TradingEventType } from "@/lib/execution/events/trading-event";

export type RouterOrderLifecycle =
  | "submitted"
  | "accepted"
  | "partially_filled"
  | "filled"
  | "rejected"
  | "cancelled"
  | "unknown";

export function mapBrokerOrderToLifecycle(order: BrokerOrder): RouterOrderLifecycle {
  switch (order.status) {
    case "filled": {
      if (!Number.isFinite(order.filledQuantity) || order.filledQuantity <= 0) {
        return "unknown";
      }
      if (order.filledQuantity > order.quantity) {
        return "unknown";
      }
      if (order.filledQuantity < order.quantity) {
        return "partially_filled";
      }
      return "filled";
    }
    case "partially_filled":
      if (
        !Number.isFinite(order.filledQuantity) ||
        order.filledQuantity <= 0 ||
        order.filledQuantity >= order.quantity
      ) {
        return "unknown";
      }
      return "partially_filled";
    case "accepted":
    case "pending":
      return order.status === "pending" ? "submitted" : "accepted";
    case "rejected":
      return "rejected";
    case "cancelled":
      return "cancelled";
    default:
      return "unknown";
  }
}

export function tradingEventTypeForLifecycle(
  lifecycle: RouterOrderLifecycle,
): TradingEventType {
  switch (lifecycle) {
    case "filled":
      return "ORDER_FILLED";
    case "partially_filled":
      return "ORDER_PARTIAL_FILL";
    case "accepted":
    case "submitted":
      return "ORDER_ACCEPTED";
    case "cancelled":
      return "ORDER_CANCELLED";
    case "rejected":
      return "ORDER_REJECTED";
    case "unknown":
    default:
      return "SYSTEM_ERROR";
  }
}