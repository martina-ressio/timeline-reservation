import { Reservation, UUID } from "../types/reservation";

export interface ConflictCheck {
  hasConflict: boolean;
  conflictingReservationIds: UUID[];
  reason?: "overlap" | "capacity_exceeded" | "outside_service_hours";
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

  return {
    hasConflict: conflicts.length > 0,
    conflictingReservationIds: conflicts,
    reason: conflicts.length > 0 ? "overlap" : undefined,
  };
};
