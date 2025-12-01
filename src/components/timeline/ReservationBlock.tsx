import { useCallback, useEffect, useRef, useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import { Reservation } from "../../types/reservation.ts";

import {
  BASE_SLOT_WIDTH,
  calculateReservationOffset,
  calculateReservationWidth,
  formatReservationTimeRange,
} from "../../helpers/timeline.ts";

import {
  PRIORITY_LABELS,
  PRIORITY_BADGE_VARIANTS,
} from "../../constants/reservation.ts";

import { getReservationBlockStyles } from "../../styles/reservation.ts";
import FloatingTooltip from "../shared/FloatingTooltip.tsx";
import Badge from "../shared/Badge.tsx";
import { useReservationDrag } from "../../hooks/useReservationDrag.ts";
import { ConflictCheck, ConflictReason } from "../../helpers/conflicts.ts";

const PeopleIcon = () => (
  <svg
    aria-hidden="true"
    className="h-3.5 w-3.5 opacity-70"
    viewBox="0 0 24 24"
    fill="currentColor"
  >
    <path d="M9 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8m6-4a4 4 0 1 0 8 0 4 4 0 0 0-8 0m-8 6c-3.866 0-7 2.239-7 5v2h14v-2c0-2.761-3.134-5-7-5m10 0c-.686 0-1.35.07-1.984.2 1.196 1.081 1.984 2.533 1.984 4.2v2h8v-2c0-2.761-3.134-5-7-5" />
  </svg>
);

interface ReservationBlockProps {
  reservation: Reservation;
  isDragging?: boolean;
  slotWidth?: number;
  isSelected?: boolean;
  conflict?: ConflictCheck;
  reservationsLookup?: Record<string, Reservation>;
  onSelect?: (reservation: Reservation, event: React.MouseEvent) => void;
  onDoubleClick?: (reservation: Reservation) => void;
  onContextMenu?: (reservation: Reservation, x: number, y: number) => void;
  onResize?: (
    reservationId: string,
    newDuration: number,
    resizeLeft: boolean,
  ) => void;
}

const ReservationBlock = ({
  slotWidth = BASE_SLOT_WIDTH,
  reservation,
  isSelected = false,
  conflict,
  reservationsLookup = {},
  onSelect,
  onDoubleClick,
  onContextMenu,
  onResize,
}: ReservationBlockProps) => {
  const blockRef = useRef<HTMLDivElement>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);
  const [isResizing, setIsResizing] = useState<"left" | "right" | null>(null);
  const resizeStartRef = useRef({ x: 0, duration: 0 });
  const isResizingRef = useRef(false);

  const {
    setNodeRef: setDragRef,
    attributes,
    listeners,
    style: dragStyle,
    isDragging,
  } = useReservationDrag(reservation);

  const { setNodeRef: setDropRef } = useDroppable({
    id: `drop-${reservation.id}`,
    data: {
      type: "reservation",
      reservation,
    },
  });

  const left = calculateReservationOffset(reservation.startTime, slotWidth);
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
  const hasConflict = conflict?.hasConflict ?? false;
  const conflictReasons = conflict?.reasons ?? [];
  const conflictingNames = (conflict?.conflictingReservationIds ?? [])
    .map((id) => reservationsLookup[id]?.customer.name)
    .filter(Boolean);

  const conflictReasonLabels: Record<ConflictReason, string> = {
    overlap: "Overlaps another reservation",
    capacity_exceeded: "Exceeds table capacity",
    outside_service_hours: "Outside service hours",
  };

  const rafIdRef = useRef<number | null>(null);

  const updateAnchorRect = useCallback(() => {
    if (blockRef.current) {
      setAnchorRect(blockRef.current.getBoundingClientRect());
    }
  }, []);

  const updateAnchorRectThrottled = useCallback(() => {
    if (rafIdRef.current !== null) return;

    rafIdRef.current = requestAnimationFrame(() => {
      if (blockRef.current) {
        setAnchorRect(blockRef.current.getBoundingClientRect());
      }
      rafIdRef.current = null;
    });
  }, []);

  const handleMouseEnter = useCallback(() => {
    updateAnchorRect();
    setIsHovered(true);
  }, [updateAnchorRect]);

  const handleMouseLeave = useCallback(() => {
    setIsHovered(false);
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);

  const handleMouseMove = useCallback(() => {
    if (isHovered) {
      updateAnchorRectThrottled();
    }
  }, [isHovered, updateAnchorRectThrottled]);

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      if (isResizingRef.current) {
        e.stopPropagation();
        return;
      }
      if (onSelect) {
        onSelect(reservation, e);
      }
    },
    [onSelect, reservation],
  );

  const handleDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      if (isResizingRef.current) {
        e.stopPropagation();
        return;
      }
      if (onDoubleClick) {
        onDoubleClick(reservation);
      }
    },
    [onDoubleClick, reservation],
  );

  const handleContextMenu = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (onContextMenu) {
        onContextMenu(reservation, e.clientX, e.clientY);
      }
    },
    [onContextMenu, reservation],
  );

  const handleResizeStart = useCallback(
    (e: React.MouseEvent, side: "left" | "right") => {
      e.stopPropagation();
      e.preventDefault();
      isResizingRef.current = true;
      setIsResizing(side);
      resizeStartRef.current = {
        x: e.clientX,
        duration: reservation.durationMinutes,
      };
    },
    [reservation.durationMinutes],
  );

  useEffect(() => {
    if (!isResizing || !onResize) return;

    const handleMouseMove = (e: MouseEvent) => {};

    const handleMouseUp = (e: MouseEvent) => {
      const deltaX = e.clientX - resizeStartRef.current.x;
      const deltaSlots = Math.round(deltaX / slotWidth);
      const deltaMinutes = deltaSlots * 15;

      let newDuration = resizeStartRef.current.duration;
      if (isResizing === "right") {
        newDuration += deltaMinutes;
      } else {
        newDuration -= deltaMinutes;
      }

      newDuration = Math.max(30, Math.min(360, newDuration));

      if (newDuration !== reservation.durationMinutes) {
        onResize(reservation.id, newDuration, isResizing === "left");
      }
      setIsResizing(null);

      setTimeout(() => {
        isResizingRef.current = false;
      }, 10);
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };
  }, [
    isResizing,
    slotWidth,
    onResize,
    reservation.id,
    reservation.durationMinutes,
  ]);

  useEffect(() => {
    if (!isHovered) return;

    window.addEventListener("scroll", updateAnchorRectThrottled, true);
    window.addEventListener("resize", updateAnchorRectThrottled);

    return () => {
      window.removeEventListener("scroll", updateAnchorRectThrottled, true);
      window.removeEventListener("resize", updateAnchorRectThrottled);
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [isHovered]);

  const mergedRef = useCallback(
    (node: HTMLDivElement | null) => {
      blockRef.current = node;
      setDragRef(node);
      setDropRef(node);
    },
    [setDragRef, setDropRef],
  );

  return (
    <>
      <div
        ref={mergedRef}
        data-reservation-block
        className="absolute inset-y-0 z-10 transition-opacity cursor-pointer"
        style={{
          left: `${left}px`,
          width: `${width}px`,
          ...dragStyle,
        }}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onMouseMove={handleMouseMove}
        onContextMenu={handleContextMenu}
        {...attributes}
        {...(isResizing ? {} : listeners)}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
      >
        <div
          className={`h-full rounded-md px-3 py-2 shadow-sm flex flex-col justify-between select-none relative ${
            isSelected ? "ring-4 ring-blue-600 ring-inset shadow-lg" : ""
          } ${hasConflict ? "ring-2 ring-red-500 ring-offset-1 ring-offset-white" : ""}`}
          style={blockStyles}
        >
          {hasConflict && (
            <div className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-white text-[10px] font-bold shadow">
              !
            </div>
          )}
          {onResize && (
            <div
              className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/20 transition-colors"
              onMouseDown={(e) => handleResizeStart(e, "left")}
            />
          )}

          <div className="flex flex-wrap items-center gap-1 text-xs font-semibold leading-tight pb-0.5 -mt-0.5">
            <span className="min-w-0 flex-1 truncate">
              {reservation.customer.name}
            </span>
            {priorityLabel && (
              <Badge variant={badgeVariant}>{priorityLabel}</Badge>
            )}
          </div>
          <div className="mt-0 flex items-center justify-between gap-2 text-[11px] leading-tight">
            <span className="flex items-center gap-1">
              <PeopleIcon />
              {reservation.partySize} people
            </span>
            <span>{timeRange}</span>
          </div>

          {onResize && (
            <div
              className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/20 transition-colors"
              onMouseDown={(e) => handleResizeStart(e, "right")}
            />
          )}
        </div>
      </div>

      <FloatingTooltip anchor={anchorRect} visible={isHovered}>
        <p className="font-semibold">{reservation.customer.name}</p>
        <p>{timeRange}</p>
        <p>People: {reservation.partySize}</p>
        <p>Status: {reservation.status}</p>
        <p>Phone: {reservation.customer.phone}</p>
        {reservation.notes && <p>Notes: {reservation.notes}</p>}
        {reservation.source && <p>Source: {reservation.source}</p>}
        {hasConflict && (
          <div className="mt-1 text-red-600">
            <p className="font-semibold">Conflict detected</p>
            {conflictReasons.map((reason) => (
              <p key={`${reservation.id}-${reason}`}>
                {conflictReasonLabels[reason]}
              </p>
            ))}
            {conflictingNames.length > 0 && (
              <p>Overlaps with: {conflictingNames.join(", ")}</p>
            )}
          </div>
        )}
      </FloatingTooltip>
    </>
  );
};

export default ReservationBlock;
