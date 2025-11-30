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

interface ReservationBlockProps {
  reservation: Reservation;
  isDragging?: boolean;
  slotWidth?: number;
  onSelect?: (reservation: Reservation) => void;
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
  onSelect,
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
        onSelect(reservation);
      }
    },
    [onSelect, reservation],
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

    const handleMouseMove = (e: MouseEvent) => {
    };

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
        onClick={handleClick}
        onContextMenu={handleContextMenu}
        {...attributes}
        {...(isResizing ? {} : listeners)}
      >
        <div
          className="h-full rounded-md px-3 py-2 shadow-sm flex flex-col justify-between select-none relative"
          style={blockStyles}
        >
          {/* Left resize handle */}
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
            <span>{reservation.partySize} people</span>
            <span>{timeRange}</span>
          </div>

          {/* Right resize handle */}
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
      </FloatingTooltip>
    </>
  );
};

export default ReservationBlock;
