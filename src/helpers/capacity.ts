import { START_HOUR, END_HOUR, SLOT_MINUTES } from "../constants/timeline";
import { Reservation } from "../types/reservation";
import { getMinutesIntoTimeline } from "./timeline";

const TOTAL_TIMELINE_MINUTES = (END_HOUR - START_HOUR) * 60;
const TOTAL_SLOTS = TOTAL_TIMELINE_MINUTES / SLOT_MINUTES;

export type CapacitySlot = {
  index: number;
  usedSeats: number;
  percent: number;
  startLabel: string;
  startMinutes: number;
};

const minutesToLabel = (minutesFromStart: number) => {
  const absoluteMinutes = START_HOUR * 60 + minutesFromStart;
  const hours = Math.floor(absoluteMinutes / 60);
  const mins = absoluteMinutes % 60;
  return `${hours.toString().padStart(2, "0")}:${mins
    .toString()
    .padStart(2, "0")}`;
};

// buildCapacityTimeline aggregates party sizes into 15-minute slots so we can
// display utilization percentages without repeatedly walking every reservation.
export const buildCapacityTimeline = (
  reservations: Reservation[],
  totalTableCapacity: number,
): CapacitySlot[] => {
  const usage = Array.from({ length: TOTAL_SLOTS }, () => 0);

  reservations.forEach((reservation) => {
    const startMinutes = getMinutesIntoTimeline(reservation.startTime);
    const endMinutes = getMinutesIntoTimeline(reservation.endTime);
    let startSlot = Math.floor(startMinutes / SLOT_MINUTES);
    let endSlot = Math.ceil(endMinutes / SLOT_MINUTES);

    if (endSlot === startSlot) {
      endSlot = startSlot + 1;
    }

    startSlot = Math.max(0, Math.min(TOTAL_SLOTS, startSlot));
    endSlot = Math.max(startSlot + 1, Math.min(TOTAL_SLOTS, endSlot));

    for (let slot = startSlot; slot < endSlot; slot += 1) {
      usage[slot] += reservation.partySize;
    }
  });

  return usage.map((usedSeats, index) => {
    const percent =
      totalTableCapacity > 0
        ? Math.min(usedSeats / totalTableCapacity, 1)
        : 0;
    const startMinutes = index * SLOT_MINUTES;
    return {
      index,
      usedSeats,
      percent,
      startLabel: minutesToLabel(startMinutes),
      startMinutes,
    };
  });
};
