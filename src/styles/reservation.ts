import { CSSProperties } from "react";
import { ReservationStatus } from "../types/reservation";
import { STATUS_COLORS } from "../data/reservations";

const LIGHT_BACKGROUND_STATUSES: ReservationStatus[] = ["PENDING", "FINISHED"];

export const getReservationBlockStyles = (
  status: ReservationStatus
): CSSProperties => {
  const isLightBackground = LIGHT_BACKGROUND_STATUSES.includes(status);
  const isCancelled = status === "CANCELLED";

  const styles: CSSProperties = {
    backgroundColor: STATUS_COLORS[status],
    color: isLightBackground ? "#1F2937" : "#FFFFFF",
  };

  if (isCancelled) {
    styles.backgroundImage =
      "repeating-linear-gradient(135deg, rgba(255,255,255,0.5) 0, rgba(255,255,255,0.5) 10px, transparent 10px, transparent 20px)";
    styles.border = "1px dashed #374151";
    styles.color = "#1F2937";
  }

  return styles;
};
