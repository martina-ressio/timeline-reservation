import { CSSProperties } from "react";
import { TimeSlot } from "../types/reservation";

export const getGridLineStyles = (slot: TimeSlot): CSSProperties => {
  if (slot.isHour) {
    return { width: "1.5px", backgroundColor: "#64748B" };
  }
  if (slot.isHalfHour) {
    return { width: "1px", backgroundColor: "#94A3B8" };
  }
  if (slot.isQuarter) {
    return { width: "1px", backgroundColor: "#CBD5E1" };
  }
  return { width: "1px", backgroundColor: "#E2E8F0" };
};

export const getLabelStyles = (slot: TimeSlot): CSSProperties => ({
  fontSize: slot.isHour ? "12px" : "10px",
  color: slot.isHour ? "#000000" : "#6B7280",
});
