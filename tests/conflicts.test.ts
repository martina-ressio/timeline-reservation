import { describe, expect, test } from "vitest";
import { checkReservationConflict } from "../src/helpers/conflicts";
import { Reservation } from "../src/types/reservation";

const baseReservation: Reservation = {
  id: "RES_BASE",
  tableId: "T1",
  customer: { name: "Test", phone: "123" },
  partySize: 2,
  startTime: "2025-10-15T20:00:00-03:00",
  endTime: "2025-10-15T21:30:00-03:00",
  durationMinutes: 90,
  status: "CONFIRMED",
  priority: "STANDARD",
  createdAt: "2025-10-14T10:00:00-03:00",
  updatedAt: "2025-10-14T10:00:00-03:00",
};

const clone = (reservation: Reservation, overrides: Partial<Reservation>) => ({
  ...reservation,
  ...overrides,
});

describe("checkReservationConflict", () => {
  test("detects overlapping reservations on the same table", () => {
    const other = clone(baseReservation, {
      id: "RES_OTHER",
      startTime: "2025-10-15T20:30:00-03:00",
      endTime: "2025-10-15T22:00:00-03:00",
    });

    const result = checkReservationConflict(
      baseReservation,
      [baseReservation, other],
      baseReservation.id,
    );

    expect(result.hasConflict).toBe(true);
    expect(result.conflictingReservationIds).toContain("RES_OTHER");
  });

  test("ignores reservations from different tables", () => {
    const otherTable = clone(baseReservation, {
      id: "RES_T2",
      tableId: "T2",
    });

    const result = checkReservationConflict(baseReservation, [otherTable]);

    expect(result.hasConflict).toBe(false);
  });

  test("respects excludeId parameter", () => {
    const overlapping = clone(baseReservation, { id: "RES_DUPLICATE" });

    const result = checkReservationConflict(
      baseReservation,
      [overlapping],
      "RES_DUPLICATE",
    );

    expect(result.hasConflict).toBe(false);
  });

  test("uses durationMinutes when determining overlaps", () => {
    const paddedReservation = clone(baseReservation, {
      id: "RES_PADDED",
      endTime: "2025-10-15T23:00:00-03:00",
    });

    const laterReservation = clone(baseReservation, {
      id: "RES_LATE",
      startTime: "2025-10-15T22:00:00-03:00",
      endTime: "2025-10-15T23:30:00-03:00",
    });

    const result = checkReservationConflict(
      paddedReservation,
      [paddedReservation, laterReservation],
      paddedReservation.id,
    );

    expect(result.hasConflict).toBe(false);
  });
});
