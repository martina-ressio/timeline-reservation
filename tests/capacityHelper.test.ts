import { describe, it, expect } from "vitest";
import { buildCapacityTimeline } from "../src/helpers/capacity";
import { getMinutesIntoTimeline } from "../src/helpers/timeline";
import { SLOT_MINUTES } from "../src/constants/timeline";
import { Reservation } from "../src/types/reservation";

const baseReservation: Reservation = {
  id: "RES_TEST",
  tableId: "T1",
  customer: { name: "Test", phone: "123" },
  partySize: 4,
  startTime: "2025-10-15T11:00:00-03:00",
  endTime: "2025-10-15T12:00:00-03:00",
  durationMinutes: 60,
  status: "CONFIRMED",
  priority: "STANDARD",
  createdAt: "2025-10-14T10:00:00-03:00",
  updatedAt: "2025-10-14T10:00:00-03:00",
};

describe("buildCapacityTimeline", () => {
  it("distributes party size across slots and computes percent", () => {
    const slots = buildCapacityTimeline([baseReservation], 8);
    const slotIndex = Math.floor(
      getMinutesIntoTimeline(baseReservation.startTime) / SLOT_MINUTES,
    );
    const firstSlot = slots[slotIndex];
    expect(firstSlot.usedSeats).toBe(4);
    expect(firstSlot.percent).toBeCloseTo(0.5);

    const laterSlot = slots[slotIndex + 4];
    expect(laterSlot.usedSeats).toBe(0);
  });

  it("clamps slots and handles zero capacity", () => {
    const reservation: Reservation = {
      ...baseReservation,
      partySize: 10,
      startTime: "2025-10-15T23:00:00-03:00",
      endTime: "2025-10-16T00:00:00-03:00",
    };

    const slots = buildCapacityTimeline([reservation], 0);
    const index = 48; // slot around 23:00
    expect(slots[index].usedSeats).toBe(10);
    expect(slots[index].percent).toBe(0);
  });
});
