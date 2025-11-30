import { ReservationPriority } from "../types/reservation";

export const PRIORITY_LABELS: Record<ReservationPriority, string> = {
  STANDARD: "",
  VIP: "VIP",
  LARGE_GROUP: "Large Group",
};

export const PRIORITY_BADGE_VARIANTS = {
  VIP: "warning",
  LARGE_GROUP: "info",
  STANDARD: "neutral",
} as const;
