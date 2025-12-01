import { START_HOUR, END_HOUR } from "../constants/timeline";
import { Reservation, Table, UUID } from "../types/reservation";

const MINUTE_IN_MS = 60_000;

const getReservationBounds = (reservation: Reservation) => {
  const startDate = new Date(reservation.startTime);
  const startMs = startDate.getTime();

  const hasDuration =
    typeof reservation.durationMinutes === "number" &&
    reservation.durationMinutes > 0;

  if (!Number.isNaN(startMs) && hasDuration) {
    const endMs = startMs + reservation.durationMinutes * MINUTE_IN_MS;
    return {
      startMs,
      endMs,
      endDate: new Date(endMs),
    };
  }

  const fallbackEnd = new Date(reservation.endTime);

  return {
    startMs,
    endMs: fallbackEnd.getTime(),
    endDate: fallbackEnd,
  };
};

const minutesFromDate = (date: Date) =>
  date.getHours() * 60 + date.getMinutes();

export type ConflictReason =
  | "overlap"
  | "capacity_exceeded"
  | "outside_service_hours";

export interface ConflictCheck {
  hasConflict: boolean;
  conflictingReservationIds: UUID[];
  reasons: ConflictReason[];
}

export const checkReservationConflict = (
  reservation: Reservation,
  allReservations: Reservation[],
  excludeId?: UUID,
): ConflictCheck => {
  const conflicts: UUID[] = [];

  const { startMs: startTime, endMs: endTime } =
    getReservationBounds(reservation);

  for (const other of allReservations) {
    if (other.id === excludeId || other.id === reservation.id) continue;
    if (other.tableId !== reservation.tableId) continue;

    const { startMs: otherStart, endMs: otherEnd } =
      getReservationBounds(other);

    const overlaps = startTime < otherEnd && endTime > otherStart;

    if (overlaps) {
      conflicts.push(other.id);
    }
  }

  const hasConflict = conflicts.length > 0;

  return {
    hasConflict,
    conflictingReservationIds: conflicts,
    reasons: hasConflict ? ["overlap"] : [],
  };
};

const minutesFromISO = (iso: string) => {
  const date = new Date(iso);
  return date.getHours() * 60 + date.getMinutes();
};

const ensureEntry = (
  map: Record<string, ConflictCheck>,
  id: string,
): ConflictCheck => {
  if (!map[id]) {
    map[id] = {
      hasConflict: false,
      conflictingReservationIds: [],
      reasons: [],
    };
  }
  return map[id];
};

const addReason = (
  map: Record<string, ConflictCheck>,
  reservationId: string,
  reason: ConflictReason,
) => {
  const entry = ensureEntry(map, reservationId);
  entry.hasConflict = true;
  if (!entry.reasons.includes(reason)) {
    entry.reasons.push(reason);
  }
};

// evaluateReservationConflicts walks table-by-table, sorts reservations by start
// time, and only compares neighbors. This keeps overlap detection close to O(n)
// while annotating each reservation with the reasons it is in conflict.
export const evaluateReservationConflicts = (
  reservations: Reservation[],
  tablesById: Record<string, Table>,
) => {
  const result: Record<string, ConflictCheck> = {};

  const tableGroups: Record<string, Reservation[]> = {};
  reservations.forEach((reservation) => {
    if (!tableGroups[reservation.tableId]) {
      tableGroups[reservation.tableId] = [];
    }
    tableGroups[reservation.tableId].push(reservation);
  });

  Object.values(tableGroups).forEach((group) => {
    const sorted = [...group].sort(
      (a, b) =>
        new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
    );

    for (let i = 0; i < sorted.length; i++) {
      const current = sorted[i];
      const currentEntry = ensureEntry(result, current.id);
      const table = tablesById[current.tableId];
      const currentBounds = getReservationBounds(current);
      const currentStart = currentBounds.startMs;
      const currentEnd = currentBounds.endMs;
      if (table) {
        if (current.partySize > table.capacity.max) {
          addReason(result, current.id, "capacity_exceeded");
        }
      }

      const startMinutes = minutesFromISO(current.startTime);
      const endMinutes = minutesFromDate(currentBounds.endDate);
      const serviceStart = START_HOUR * 60;
      const serviceEnd = END_HOUR * 60;

      if (startMinutes < serviceStart || endMinutes > serviceEnd) {
        addReason(result, current.id, "outside_service_hours");
      }

      for (let j = i + 1; j < sorted.length; j++) {
        const next = sorted[j];
        const nextBounds = getReservationBounds(next);
        const nextStart = nextBounds.startMs;
        const nextEnd = nextBounds.endMs;

        const overlaps = currentStart < nextEnd && currentEnd > nextStart;

        if (overlaps) {
          addReason(result, current.id, "overlap");
          addReason(result, next.id, "overlap");
          currentEntry.conflictingReservationIds.push(next.id);
          ensureEntry(result, next.id).conflictingReservationIds.push(
            current.id,
          );
        }
      }
    }
  });

  reservations.forEach((reservation) => {
    ensureEntry(result, reservation.id);
  });

  return result;
};
