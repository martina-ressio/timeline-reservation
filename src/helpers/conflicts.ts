import { START_HOUR, END_HOUR } from "../constants/timeline";
import { Reservation, Table, UUID } from "../types/reservation";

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

  const startTime = new Date(reservation.startTime).getTime();
  const endTime = new Date(reservation.endTime).getTime();

  for (const other of allReservations) {
    if (other.id === excludeId || other.id === reservation.id) continue;
    if (other.tableId !== reservation.tableId) continue;

    const otherStart = new Date(other.startTime).getTime();
    const otherEnd = new Date(other.endTime).getTime();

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
      if (table) {
        if (
          current.partySize < table.capacity.min ||
          current.partySize > table.capacity.max
        ) {
          addReason(result, current.id, "capacity_exceeded");
        }
      }

      const startMinutes = minutesFromISO(current.startTime);
      const endMinutes = minutesFromISO(current.endTime);
      const serviceStart = START_HOUR * 60;
      const serviceEnd = END_HOUR * 60;

      if (startMinutes < serviceStart || endMinutes > serviceEnd) {
        addReason(result, current.id, "outside_service_hours");
      }

      for (let j = i + 1; j < sorted.length; j++) {
        const next = sorted[j];
        const currentStart = new Date(current.startTime).getTime();
        const currentEnd = new Date(current.endTime).getTime();
        const nextStart = new Date(next.startTime).getTime();
        const nextEnd = new Date(next.endTime).getTime();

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
