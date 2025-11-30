import { Reservation } from "../../types/reservation";
import {
  calculateReservationWidth,
  formatReservationTimeRange,
} from "../../helpers/timeline";
import {
  PRIORITY_LABELS,
  PRIORITY_BADGE_VARIANTS,
} from "../../constants/reservation";
import { getReservationBlockStyles } from "../../styles/reservation";
import Badge from "../shared/Badge";

interface DraggingReservationProps {
  reservation: Reservation;
  hasConflict?: boolean;
  slotWidth: number;
}

const DraggingReservation = ({
  reservation,
  hasConflict = false,
  slotWidth,
}: DraggingReservationProps) => {
  const width = calculateReservationWidth(
    reservation.durationMinutes,
    slotWidth,
  );
  const timeRange = formatReservationTimeRange(
    reservation.startTime,
    reservation.endTime,
  );
  const priorityLabel = PRIORITY_LABELS[reservation.priority];
  const badgeVariant = PRIORITY_BADGE_VARIANTS[reservation.priority];
  const blockStyles = getReservationBlockStyles(reservation.status);

  return (
    <div
      className="h-14 cursor-grabbing opacity-90"
      style={{ width: `${width}px` }}
    >
      <div
        className={`h-full rounded-md px-3 py-2 shadow-lg flex flex-col justify-between select-none ${
          hasConflict ? "ring-4 ring-red-500" : ""
        }`}
        style={blockStyles}
      >
        <div className="flex flex-wrap items-center gap-1 text-xs font-semibold leading-tight pb-0.5 -mt-0.5">
          <span className="min-w-0 flex-1 truncate">
            {reservation.customer.name}
          </span>
          {priorityLabel && (
            <Badge variant={badgeVariant}>{priorityLabel}</Badge>
          )}
        </div>
        <div className="mt-0 flex items-center justify-between gap-2 text-[11px] leading-tight">
          <span>{reservation.partySize} people</span>
          <span>{timeRange}</span>
        </div>
      </div>
    </div>
  );
};

export default DraggingReservation;
