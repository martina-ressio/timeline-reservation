import { useEffect, useRef, useState } from "react";
import TimelineHeader from "./TimelineHeader.tsx";
import SectorSection from "./SectorSection.tsx";
import { INITIAL_RESERVATIONS, SECTORS } from "../../data/reservations.ts";

import {
  TABLE_COLUMN_WIDTH,
  EXTRA_RIGHT_PADDING,
} from "../../constants/timeline.ts";

import {
  buildTimeSlots,
  computeCurrentTimeOffset,
  buildSectorsWithTables,
  BASE_SLOT_WIDTH,
  calculateReservationOffset,
} from "../../helpers/timeline.ts";

import { Reservation } from "../../types/reservation.ts";

const reservationsByTable = (() => {
  const map: Record<string, Reservation[]> = {};

  INITIAL_RESERVATIONS.forEach((reservation) => {
    if (!map[reservation.tableId]) {
      map[reservation.tableId] = [];
    }
    map[reservation.tableId].push(reservation);
  });

  Object.values(map).forEach((reservations) =>
    reservations.sort(
      (a, b) =>
        new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
    ),
  );

  return map;
})();

const earliestReservationOffset = (() => {
  if (INITIAL_RESERVATIONS.length === 0) return 0;
  const earliestReservation = INITIAL_RESERVATIONS.reduce(
    (earliest, current) =>
      new Date(current.startTime) < new Date(earliest.startTime)
        ? current
        : earliest,
    INITIAL_RESERVATIONS[0],
  );
  return calculateReservationOffset(earliestReservation.startTime);
})();

const ReservationTimeline = () => {
  const headerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const hasInitializedScroll = useRef(false);
  const [expandedSectors, setExpandedSectors] = useState<Set<string>>(
    () => new Set(SECTORS.map((s) => s.id)),
  );

  const timeSlots = buildTimeSlots();
  const slotsWidth = timeSlots.length * BASE_SLOT_WIDTH;
  const timelineWidth = TABLE_COLUMN_WIDTH + slotsWidth;
  const currentTimeOffset = computeCurrentTimeOffset(BASE_SLOT_WIDTH);
  const sectorsWithTables = buildSectorsWithTables();

  const toggleSector = (sectorId: string) => {
    setExpandedSectors((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(sectorId)) {
        newSet.delete(sectorId);
      } else {
        newSet.add(sectorId);
      }
      return newSet;
    });
  };

  const isExpanded = (sectorId: string) => {
    return expandedSectors.has(sectorId);
  };

  const handleContentScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (headerRef.current) {
      headerRef.current.scrollLeft = e.currentTarget.scrollLeft;
    }
  };

  const handleHeaderScrollSync = (scrollLeft: number) => {
    if (contentRef.current) {
      contentRef.current.scrollLeft = scrollLeft;
    }
  };

  useEffect(() => {
    if (hasInitializedScroll.current) return;
    if (!headerRef.current || !contentRef.current) return;

    const targetOffset =
      currentTimeOffset > 0 ? currentTimeOffset : earliestReservationOffset;

    if (targetOffset < 0) {
      hasInitializedScroll.current = true;
      return;
    }

    headerRef.current.scrollLeft = targetOffset;
    contentRef.current.scrollLeft = targetOffset;
    hasInitializedScroll.current = true;
  }, [currentTimeOffset, earliestReservationOffset]);

  return (
    <div className="flex flex-col bg-slate-50 text-slate-900 w-full h-screen">
      <TimelineHeader
        ref={headerRef}
        currentTimeOffset={currentTimeOffset}
        timeSlots={timeSlots}
        timelineWidth={timelineWidth}
        tableColumnWidth={TABLE_COLUMN_WIDTH}
        onScrollSync={handleHeaderScrollSync}
      />

      <div
        ref={contentRef}
        className="relative bg-white overflow-x-auto overflow-y-auto border-b border-slate-200 flex-1"
        onScroll={handleContentScroll}
        style={{ scrollbarWidth: "thin" }}
      >
        <div
          className="relative"
          style={{
            width: timelineWidth + EXTRA_RIGHT_PADDING,
            paddingRight: EXTRA_RIGHT_PADDING,
          }}
        >
          {currentTimeOffset > 0 && (
            <div
              className="pointer-events-none absolute top-0 bottom-0 bg-red-500"
              style={{
                left: TABLE_COLUMN_WIDTH + currentTimeOffset,
                width: "2px",
                zIndex: 15,
              }}
            />
          )}

          {sectorsWithTables.map((sector) => (
            <SectorSection
              key={sector.id}
              sector={sector}
              expanded={isExpanded(sector.id)}
              onToggle={toggleSector}
              slotsWidth={slotsWidth}
              tableColumnWidth={TABLE_COLUMN_WIDTH}
              timeSlots={timeSlots}
              reservationsByTable={reservationsByTable}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default ReservationTimeline;
